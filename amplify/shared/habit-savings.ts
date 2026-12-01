import { confirmHabitSlotReports } from './habit-slots'
import { parseSlots } from './habit-slot-policy'
import { publicReport } from './habit-reports'
export { publicReport } from './habit-reports'
import { reportProtection } from './report-protection'
import { createHash } from 'node:crypto'
import {
  QueryCommand,
  ScanCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb'
import {
  checked,
  lcaRequests,
  resolveLcaUpdates,
  resolvedLcaIds,
} from '../functions/progress-challenge/completion-actions'
import { listAll, safeJsonParse } from '../functions/progress-challenge/utils'
import { getItem, impactDb, retryConflict, updateItem } from './impact-store'

export const linkId = (
  userId: string,
  challengeId: string,
  requestId: string,
) =>
  createHash('sha256')
    .update(JSON.stringify([userId, challengeId, requestId]))
    .digest('hex')

// History navigation needs dates/IDs, not every previous report's products.
// Always include the strongly-read selected event, even if the list is briefly stale.
export function checkInSummaries(history: any[], selected: any) {
  const owned = [...history, selected].filter(
    (row) =>
      row && row.userId === selected.userId && row.habitId === selected.habitId,
  )
  return [
    ...new Map(
      owned.map((row) => [
        row.id,
        {
          id: row.id,
          occurredAt: row.occurredAt,
          status: row.savingsStatus || 'UNREPORTED',
        },
      ]),
    ).values(),
  ].sort(
    (a, b) =>
      Date.parse(b.occurredAt) - Date.parse(a.occurredAt) ||
      a.id.localeCompare(b.id),
  )
}

// "Previous" means the immediately preceding occurrence, including an unanswered
// or no-savings occurrence. Never substitute an older domain-specific report.
export function previousCheckIn(history: any[], selected: any) {
  const timestamp = Date.parse(selected.occurredAt)
  return (
    history
      .filter(
        (row) =>
          row.userId === selected.userId &&
          row.habitId === selected.habitId &&
          row.id !== selected.id &&
          Date.parse(row.occurredAt) < timestamp,
      )
      .sort(
        (a, b) =>
          Date.parse(b.occurredAt) - Date.parse(a.occurredAt) ||
          a.id.localeCompare(b.id),
      )[0] || null
  )
}

// Resolve tutorial ownership from content, including existing requests/history.
export async function tutorialSource(
  models: any,
  state: any,
  requestId: string,
  challenge: any,
) {
  let code: string | undefined
  let nodeId: string | undefined
  let personalTaskId: string | undefined
  let country = challenge.country
  if (requestId.startsWith('task:') && !requestId.slice(5).includes(':')) {
    const node = checked(
      await models.ChallengeNode.get({ id: requestId.slice(5) }),
    )
    if (!node || node.challengeId !== state.challengeId || node.type !== 'task')
      return null
    code = node.contentCode
    nodeId = node.id
  } else if (
    requestId.startsWith('personal-task:') ||
    requestId.startsWith('task:personal:')
  ) {
    const id = requestId.startsWith('personal-task:')
      ? requestId.slice(14)
      : requestId.slice(14)
    personalTaskId = id
    const assignments = await listAll<any>(
      models.ChallengeGroupTodoAssignment.list,
      {
        filter: { userId: { eq: state.userId }, personalTaskId: { eq: id } },
        limit: 250,
      },
    )
    let belongs = false
    for (const assignment of assignments) {
      const todo = checked(
        await models.ChallengeGroupTodo.get({ id: assignment.todoId }),
      )
      if (
        assignment.userId === state.userId &&
        assignment.personalTaskId === id &&
        todo?.challengeId === state.challengeId
      )
        belongs = true
    }
    if (!belongs) return null
    const task = checked(await models.PersonalTask.get({ id }))
    code = task?.taskCode
  } else if (requestId.startsWith('group-task:')) {
    const parts = requestId.split(':')
    code = parts[1]
    country = parts[2] || country
  } else if (requestId.startsWith(`task:group-task:${state.challengeId}:`)) {
    const parts = requestId.split(':')
    code = parts[3]
    country = parts[4] || country
  }
  if (!code) return null
  if (!nodeId && !personalTaskId) {
    const assignments = await listAll<any>(
      models.ChallengeGroupTodoAssignment.list,
      { filter: { userId: { eq: state.userId } }, limit: 250 },
    )
    let belongs = false
    for (const assignment of assignments) {
      if (assignment.userId !== state.userId) continue
      const todo = checked(
        await models.ChallengeGroupTodo.get({ id: assignment.todoId }),
      )
      if (
        todo?.challengeId === state.challengeId &&
        (assignment.sourceTaskCode || todo.sourceTaskCode) === code &&
        (assignment.sourceTaskCountry ||
          todo.sourceTaskCountry ||
          challenge.country) === country
      )
        belongs = true
    }
    if (!belongs) return null
  }
  const task = checked(await models.ContentTask.get({ code, country }))
  return task?.tutorial
    ? {
        code,
        country,
        nodeId,
        personalTaskId,
        title: task.taskName,
        guidance: task.lcaDescription || '',
      }
    : null
}

export async function tutorialCheckIn(
  models: any,
  userId: string,
  challengeId: string,
  requestId: string,
  tables: any,
  db = impactDb,
) {
  const state = await getItem(tables.progress, { userId, challengeId }, db)
  if (!state) throw new Error('Challenge not found')
  const challenge = checked(await models.Challenge.get({ id: challengeId }))
  if (!challenge) throw new Error('Challenge not found')
  const source = await tutorialSource(models, state, requestId, challenge)
  if (!source) return null
  const savedLink = await getItem(
    tables.links,
    { id: linkId(userId, challengeId, requestId) },
    db,
  )
  const events: any[] = []
  let cursor: any
  if (state.selectedHabitId)
    do {
      const page = await db.send(
        new ScanCommand({
          TableName: tables.events,
          ConsistentRead: true,
          FilterExpression: 'userId = :user AND habitId = :habit',
          ExpressionAttributeValues: {
            ':user': userId,
            ':habit': state.selectedHabitId,
          },
          ExclusiveStartKey: cursor,
        }),
      )
      events.push(...(page.Items || []))
      cursor = page.LastEvaluatedKey
    } while (cursor)
  const records = events
    .filter(
      (item) =>
        item.userId === userId && item.habitId === state.selectedHabitId,
    )
    .sort(
      (a, b) =>
        Date.parse(b.occurredAt) - Date.parse(a.occurredAt) ||
        a.id.localeCompare(b.id),
    )
  const slots = parseSlots(state.habitSlots)
  let item = slots
    ? records.find(
        (row) => row.id === slots.find((slot) => slot.checkInId)?.checkInId,
      )
    : savedLink
      ? records.find((row) => row.id === savedLink.checkInId)
      : undefined
  if (!slots && savedLink && !item) throw new Error('Linked report not found')
  // Tutorial completion uses the existing habit's completion, so a dated check-in
  // can predate challenge selection. A lifetime total alone never fabricates a report.
  item ||=
    records.find((row) => ['REPORTED', 'NONE'].includes(row.savingsStatus)) ||
    records[0] ||
    null
  return {
    item,
    records,
    source,
    state,
    challenge,
    linked: slots
      ? slots.length > 0 && slots.every((slot) => !!slot.checkInId)
      : savedLink?.confirmedByUser === true,
    savedLink,
    tutorial: true,
  }
}

export async function syncHabitTutorials(
  models: any,
  userId: string,
  habitId: string,
  tables: any,
  db = impactDb,
) {
  const states: any[] = []
  let cursor: any
  do {
    const page = await db.send(
      new QueryCommand({
        TableName: tables.progress,
        ConsistentRead: true,
        KeyConditionExpression: 'userId = :user',
        FilterExpression: 'selectedHabitId = :habit',
        ExpressionAttributeValues: { ':user': userId, ':habit': habitId },
        ExclusiveStartKey: cursor,
      }),
    )
    states.push(...(page.Items || []))
    cursor = page.LastEvaluatedKey
  } while (cursor)
  for (const state of states) {
    if (state.userId !== userId || state.selectedHabitId !== habitId) continue
    for (const request of lcaRequests(state)) {
      if (request.context !== 'task') continue
      const selected = await tutorialCheckIn(
        models,
        userId,
        state.challengeId,
        request.id,
        tables,
        db,
      )
      if (
        selected?.linked &&
        selected.item &&
        ['REPORTED', 'NONE'].includes(selected.item.savingsStatus)
      ) {
        await confirmHabitSavings(
          models,
          userId,
          state.challengeId,
          request.id,
          selected.item.id,
          tables,
          db,
          selected.item.savingsVersion || 0,
        )
      }
    }
  }
}

export async function reportLocked(item: any, tables: any, db = impactDb) {
  return (await reportProtection(item, tables, db)).locked
}

export async function confirmHabitSavings(
  models: any,
  userId: string,
  challengeId: string,
  requestId: string,
  checkInId: string,
  tables: any,
  db = impactDb,
  expectedVersion?: number,
) {
  const current = await getItem(tables.progress, { userId, challengeId }, db)
  if (parseSlots(current?.habitSlots))
    return confirmHabitSlotReports(
      models,
      userId,
      challengeId,
      requestId,
      checkInId,
      tables,
      db,
      expectedVersion,
    )
  for (let attempt = 0; attempt < 5; attempt++) {
    const selection = await tutorialCheckIn(
      models,
      userId,
      challengeId,
      requestId,
      tables,
      db,
    )
    if (
      !selection?.linked ||
      !selection.savedLink ||
      !selection.item ||
      selection.item.id !== checkInId
    )
      throw new Error('Select a habit check-in for this tutorial first')
    const { item, state, savedLink } = selection
    if (
      expectedVersion !== undefined &&
      (item.savingsVersion || 0) !== expectedVersion
    )
      throw new Error(
        'The savings report changed. Refresh and review it before confirming.',
      )
    if (!['REPORTED', 'NONE'].includes(item.savingsStatus))
      throw new Error('Save the selected habit check-in report first')
    if (
      resolvedLcaIds(state).includes(requestId) &&
      !lcaRequests(state).some((request) => request.id === requestId)
    )
      return { completed: !state.active }
    const flags = resolveLcaUpdates(state, requestId)
    const patch = Object.fromEntries(
      Object.entries(flags).map(([key, value]) => [
        key,
        key === 'deferredLcaRequests' || key === 'lcaShownForNodes'
          ? safeJsonParse(value, [])
          : value,
      ]),
    )
    try {
      const { UpdateExpression: ignored, ...eventCondition } = updateItem(
        tables.events,
        { id: item.id },
        item,
        {},
        ['userId', 'habitId', 'savingsVersion', 'savingsStatus'],
      )
      const { UpdateExpression: ignoredLink, ...linkCondition } = updateItem(
        tables.links,
        { id: savedLink.id },
        savedLink,
        {},
        ['checkInId', 'confirmedByUser', 'updatedAt'],
      )
      await db.send(
        new TransactWriteCommand({
          TransactItems: [
            { ConditionCheck: eventCondition },
            { ConditionCheck: linkCondition },
            {
              Update: updateItem(
                tables.progress,
                { userId, challengeId },
                state,
                { ...patch, updatedAt: new Date().toISOString() },
                ['updatedAt', 'deferredLcaRequests', 'lcaShownForNodes'],
              ),
            },
          ],
        }),
      )
      return { completed: !state.active }
    } catch (error) {
      if (!retryConflict(error) || attempt === 4) throw error
    }
  }
  throw new Error('Please refresh and try again')
}
