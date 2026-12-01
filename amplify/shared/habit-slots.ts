import {
  QueryCommand,
  ScanCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb'
import {
  getItem,
  impactDb,
  retryConflict,
  updateItem,
  conditionItem,
} from './impact-store'
import {
  autoEligible,
  parseSlots,
  planHabitSlots,
  requiredHabitOccurrences,
  slotCheckInIds,
} from './habit-slot-policy'
import { publicReport } from './habit-reports'
import {
  checked,
  lcaRequests,
  resolvedLcaIds,
  resolveLcaUpdates,
} from '../functions/progress-challenge/completion-actions'
import { listAll, safeJsonParse } from '../functions/progress-challenge/utils'

async function scanOwned(
  db: typeof impactDb,
  table: string,
  userId: string,
  field: string,
  value: string,
) {
  const items: any[] = []
  let cursor: any
  do {
    const page = await db.send(
      new ScanCommand({
        TableName: table,
        ConsistentRead: true,
        FilterExpression: 'userId = :user AND #field = :value',
        ExpressionAttributeNames: { '#field': field },
        ExpressionAttributeValues: { ':user': userId, ':value': value },
        ExclusiveStartKey: cursor,
      }),
    )
    items.push(
      ...(page.Items || []).filter(
        (row) => row.userId === userId && row[field] === value,
      ),
    )
    cursor = page.LastEvaluatedKey
  } while (cursor)
  return items
}
export async function habitStates(userId: string, tables: any, db = impactDb) {
  const items: any[] = []
  let cursor: any
  do {
    const page = await db.send(
      new QueryCommand({
        TableName: tables.progress,
        ConsistentRead: true,
        KeyConditionExpression: 'userId = :user',
        ExpressionAttributeValues: { ':user': userId },
        ExclusiveStartKey: cursor,
      }),
    )
    items.push(...(page.Items || []).filter((row) => row.userId === userId))
    cursor = page.LastEvaluatedKey
  } while (cursor)
  return items
}

// Tasks are projections of the challenge's occurrence references. Only tasks the
// user has actually reached/started are updated; no future task is manufactured.
async function reachedTutorials(
  models: any,
  state: any,
  challenge: any,
  tables: any,
  db: typeof impactDb,
) {
  const nodes = await listAll<any>(models.ChallengeNode.list, {
    filter: { challengeId: { eq: state.challengeId }, type: { eq: 'task' } },
    limit: 250,
  })
  const standard = await scanOwned(
    db,
    tables.tasks,
    state.userId,
    'challengeId',
    state.challengeId,
  )
  const tasks: Array<{
    table: string
    key: Record<string, string>
    item: any
    aliases: string[]
  }> = []
  for (const item of standard) {
    const content = checked(
      await models.ContentTask.get({
        code: item.taskCode,
        country: item.taskCountry,
      }),
    )
    if (!content?.tutorial) continue
    const matches = nodes.filter(
      (node) =>
        node.challengeId === state.challengeId &&
        node.contentCode === item.taskCode,
    )
    const known = matches.filter(
      (node) =>
        node.id === state.currentNodeId ||
        lcaRequests(state).some((r) => r.id === `task:${node.id}`) ||
        resolvedLcaIds(state).includes(`task:${node.id}`),
    )
    const relevant = known.length ? known : matches.slice(0, 1)
    tasks.push({
      table: tables.tasks,
      key: {
        userId: state.userId,
        'taskCode#taskCountry#challengeId': `${item.taskCode}#${item.taskCountry}#${state.challengeId}`,
      },
      item,
      aliases: relevant.length
        ? relevant.map((node) => `task:${node.id}`)
        : [
            `group-task:${item.taskCode}:${item.taskCountry}`,
            `task:group-task:${state.challengeId}:${item.taskCode}:${item.taskCountry}`,
          ],
    })
  }
  if (models.ChallengeGroupTodoAssignment && tables.personalTasks) {
    const assignments = await listAll<any>(
      models.ChallengeGroupTodoAssignment.list,
      { filter: { userId: { eq: state.userId } }, limit: 250 },
    )
    const seen = new Set<string>()
    for (const assignment of assignments) {
      if (
        assignment.userId !== state.userId ||
        !assignment.personalTaskId ||
        seen.has(assignment.personalTaskId)
      )
        continue
      const todo = checked(
        await models.ChallengeGroupTodo.get({ id: assignment.todoId }),
      )
      if (todo?.challengeId !== state.challengeId) continue
      const personal = checked(
        await models.PersonalTask.get({ id: assignment.personalTaskId }),
      )
      if (!personal?.taskCode) continue
      const content = checked(
        await models.ContentTask.get({
          code: personal.taskCode,
          country: challenge.country,
        }),
      )
      if (!content?.tutorial) continue
      const key = {
        userId: state.userId,
        personalTaskId: assignment.personalTaskId as string,
      }
      const item = await getItem(tables.personalTasks, key, db)
      if (item)
        tasks.push({
          table: tables.personalTasks,
          key,
          item,
          aliases: [
            `personal-task:${assignment.personalTaskId}`,
            `task:personal:${assignment.personalTaskId}`,
          ],
        })
      seen.add(assignment.personalTaskId)
    }
  }
  return tasks
}

export async function reconcileHabitChallenge(
  models: any,
  userId: string,
  challengeId: string,
  tables: any,
  db = impactDb,
  manual?: {
    slotIndex: number
    checkInId?: string | null
    expectedVersion: number
    expectedReportVersion?: number
  },
) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const state = await getItem(tables.progress, { userId, challengeId }, db)
    if (!state || state.userId !== userId || !state.selectedHabitId)
      throw new Error('Select a habit for this challenge first')
    const [challengeResult, requirementResult, habitResult] = await Promise.all(
      [
        models.Challenge.get({ id: challengeId }),
        models.ChallengeHabit.get({
          challengeId,
          habitId: state.selectedHabitId,
        }),
        models.Habit.get({ id: state.selectedHabitId }),
      ],
    )
    const challenge = checked(challengeResult)
    const requirement = checked(requirementResult)
    const habit = checked(habitResult)
    if (!challenge || !requirement || !habit)
      throw new Error('Challenge habit not found')
    const frozenSlots = parseSlots(state.habitSlots)
    const required =
      state.lcaFinalizedAt && frozenSlots?.length
        ? frozenSlots.length
        : requiredHabitOccurrences(requirement.requiredCompletions)
    const records = await scanOwned(
      db,
      tables.events,
      userId,
      'habitId',
      state.selectedHabitId,
    )
    records.sort(
      (a, b) =>
        Date.parse(b.occurredAt) - Date.parse(a.occurredAt) ||
        a.id.localeCompare(b.id),
    )
    // Preserve the original report scope of finalized challenges from older releases.
    if (state.lcaFinalizedAt && !parseSlots(state.habitSlots)) {
      if (manual)
        throw new Error('This challenge has been reviewed and is locked')
      return {
        legacy: true,
        challengeId,
        habitId: state.selectedHabitId,
        habitTitle: habit.title,
        required,
        completed: 0,
        version: 0,
        locked: true,
        slots: [],
        checkIns: [],
        tasks: [],
        changed: false,
      }
    }
    const legacy = parseSlots(state.habitSlots)
      ? []
      : await scanOwned(db, tables.links, userId, 'challengeId', challengeId)
    let working = { ...state }
    let manualEvent: any
    if (manual) {
      if (state.lcaFinalizedAt)
        throw new Error('This challenge has been reviewed and is locked')
      if (
        !Number.isInteger(manual.slotIndex) ||
        manual.slotIndex < 0 ||
        manual.slotIndex >= required
      )
        throw new Error('Invalid habit occurrence slot')
      if ((state.habitSlotsVersion || 0) !== manual.expectedVersion)
        throw new Error(
          'The selected occurrences changed. Refresh and try again.',
        )
      const slots = planHabitSlots(state, records, required, legacy)
      const old = slots[manual.slotIndex].checkInId
      const excluded = new Set<string>(state.habitExcludedCheckInIds || [])
      if (old && old !== manual.checkInId) excluded.add(old)
      if (manual.checkInId) {
        manualEvent = await getItem(tables.events, { id: manual.checkInId }, db)
        if (
          !manualEvent ||
          manualEvent.userId !== userId ||
          manualEvent.habitId !== state.selectedHabitId
        )
          throw new Error('Check-in not found for this habit')
        if (
          manual.expectedReportVersion !== undefined &&
          (manualEvent.savingsVersion || 0) !== manual.expectedReportVersion
        )
          throw new Error('The savings report changed. Refresh and try again.')
        if (
          slots.some(
            (slot) =>
              slot.index !== manual.slotIndex &&
              slot.checkInId === manual.checkInId,
          )
        )
          throw new Error('This occurrence already occupies another slot')
        excluded.delete(manual.checkInId)
        if (!records.some((row) => row.id === manual.checkInId))
          records.push(manualEvent)
      }
      slots[manual.slotIndex] = {
        index: manual.slotIndex,
        checkInId: manual.checkInId || null,
        manual: !!manual.checkInId,
      }
      working = {
        ...state,
        habitSlots: slots,
        habitExcludedCheckInIds: [...excluded],
      }
    }
    const slots = planHabitSlots(working, records, required, legacy)
    const ids = slots
      .map((slot) => slot.checkInId)
      .filter((id): id is string => !!id)
    const completed = ids.length
    const answered =
      completed === required &&
      ids.every((id) =>
        ['REPORTED', 'NONE'].includes(
          records.find((row) => row.id === id)?.savingsStatus,
        ),
      )
    if (state.lcaFinalizedAt)
      return {
        legacy: false,
        challengeId,
        habitId: state.selectedHabitId,
        habitTitle: habit.title,
        title: challenge.title,
        required,
        completed,
        version: state.habitSlotsVersion || 0,
        locked: true,
        slots: slots.map((slot) => ({
          ...slot,
          report: slot.checkInId
            ? publicReport(records.find((row) => row.id === slot.checkInId))
            : null,
        })),
        checkIns: [],
        tasks: [],
        changed: false,
      }
    const tasks = await reachedTutorials(models, state, challenge, tables, db)
    const now = new Date().toISOString()
    const taskWrites: any[] = []
    const publicTasks: any[] = []
    let requests = lcaRequests(state)
    let resolved = resolvedLcaIds(state)
    for (const task of tasks) {
      const done = completed >= required
      const patch = {
        completed: done,
        completedAt: done ? task.item.completedAt || now : null,
        updatedAt: now,
      }
      if (!!task.item.completed !== done)
        taskWrites.push({
          Update: updateItem(task.table, task.key, task.item, patch, [
            'updatedAt',
            'completed',
            'stepSubmissions',
          ]),
        })
      publicTasks.push({
        ...task.item,
        ...(!!task.item.completed !== done ? patch : {}),
        aliases: task.aliases,
      })
      const aliases = new Set(task.aliases)
      const completion = requests.find(
        (r) => aliases.has(r.id) && r.context === 'completion',
      )
      if (completion) continue // Final review always requires the user's own action.
      const existing = requests.find(
        (r) => aliases.has(r.id) && r.context === 'task',
      )
      requests = requests.filter(
        (r) => !aliases.has(r.id) || r.context !== 'task',
      )
      resolved = resolved.filter((id) => !aliases.has(id))
      if (done && !answered)
        requests.push(
          existing || {
            id: task.aliases[0],
            nodeId: task.aliases[0].startsWith('task:')
              ? task.aliases[0].slice(5)
              : state.currentNodeId,
            context: 'task',
            createdAt: now,
          },
        )
      if (done && answered) resolved.push(...task.aliases)
    }
    resolved = [...new Set(resolved)]
    const slotChanged =
      JSON.stringify(parseSlots(state.habitSlots)) !== JSON.stringify(slots) ||
      JSON.stringify(state.habitExcludedCheckInIds || []) !==
        JSON.stringify(working.habitExcludedCheckInIds || [])
    const canonicalRequests = (values: any[]) =>
      [...values].sort((a, b) => a.id.localeCompare(b.id))
    const flagChanged =
      JSON.stringify(canonicalRequests(lcaRequests(state))) !==
        JSON.stringify(canonicalRequests(requests)) ||
      JSON.stringify([...resolvedLcaIds(state)].sort()) !==
        JSON.stringify([...resolved].sort())
    const changed = slotChanged || flagChanged || taskWrites.length > 0
    const version = (state.habitSlotsVersion || 0) + (slotChanged ? 1 : 0)
    if (changed) {
      const patch = {
        habitSlots: slots,
        habitSlotsVersion: version,
        habitExcludedCheckInIds: working.habitExcludedCheckInIds || [],
        explicitHabitLinks: true,
        deferredLcaRequests: requests,
        lcaShownForNodes: resolved,
        updatedAt: now,
      }
      const writes: any[] = [
        {
          Update: updateItem(
            tables.progress,
            { userId, challengeId },
            state,
            patch,
            [
              'updatedAt',
              'selectedHabitId',
              'habitSlotsVersion',
              'habitSlots',
              'lcaFinalizedAt',
              'deferredLcaRequests',
              'lcaShownForNodes',
            ],
          ),
        },
        ...taskWrites,
      ]
      if (manualEvent)
        writes.push({
          ConditionCheck: conditionItem(
            tables.events,
            { id: manualEvent.id },
            manualEvent,
            ['userId', 'habitId', 'savingsVersion'],
          ),
        })
      try {
        await db.send(new TransactWriteCommand({ TransactItems: writes }))
      } catch (error) {
        if (!retryConflict(error) || attempt === 5) throw error
        continue
      }
    }
    return {
      legacy: false,
      challengeId,
      habitId: state.selectedHabitId,
      habitTitle: habit.title,
      title: challenge.title,
      required,
      completed,
      version,
      locked: !!state.lcaFinalizedAt,
      slots: slots.map((slot) => ({
        ...slot,
        report: slot.checkInId
          ? publicReport(records.find((row) => row.id === slot.checkInId))
          : null,
      })),
      checkIns: records.map((row) => ({
        id: row.id,
        occurredAt: row.occurredAt,
        status: row.savingsStatus || 'UNREPORTED',
        version: row.savingsVersion || 0,
        eligible: autoEligible(row, state),
      })),
      tasks: publicTasks,
      changed,
    }
  }
  throw new Error('Refresh and try again')
}

export async function syncHabitChallengeSlots(
  models: any,
  userId: string,
  habitId: string,
  tables: any,
  db = impactDb,
) {
  const states = await habitStates(userId, tables, db)
  const contexts: any[] = []
  for (const state of states)
    if (state.selectedHabitId === habitId && !state.lcaFinalizedAt)
      try {
        contexts.push(
          await reconcileHabitChallenge(
            models,
            userId,
            state.challengeId,
            tables,
            db,
          ),
        )
      } catch (error) {
        console.warn(
          'Habit slot sync will retry for challenge',
          state.challengeId,
          error,
        )
      }

  return contexts
}

export async function confirmHabitSlotReports(
  models: any,
  userId: string,
  challengeId: string,
  requestId: string,
  checkInId: string,
  tables: any,
  db = impactDb,
  expectedVersion?: number,
) {
  await reconcileHabitChallenge(models, userId, challengeId, tables, db)
  for (let attempt = 0; attempt < 5; attempt++) {
    const state = await getItem(tables.progress, { userId, challengeId }, db)
    if (!state) throw new Error('Challenge not found')
    const ids = slotCheckInIds(state)
    if (!ids.includes(checkInId))
      throw new Error('This occurrence is not included in the challenge')
    const item = await getItem(tables.events, { id: checkInId }, db)
    if (!item || item.userId !== userId) throw new Error('Check-in not found')
    if (
      expectedVersion !== undefined &&
      (item.savingsVersion || 0) !== expectedVersion
    )
      throw new Error(
        'The savings report changed. Refresh and review it before confirming.',
      )
    const request = lcaRequests(state).find((r) => r.id === requestId)
    if (!request) {
      if (resolvedLcaIds(state).includes(requestId))
        return { completed: !state.active }
      throw new Error('LCA request no longer exists; please refresh')
    }
    const requirement = checked(
      await models.ChallengeHabit.get({
        challengeId,
        habitId: state.selectedHabitId,
      }),
    )
    if (ids.length < requiredHabitOccurrences(requirement?.requiredCompletions))
      throw new Error('Record the remaining habit occurrences first')
    for (const id of ids) {
      const report = await getItem(tables.events, { id }, db)
      if (!report || !['REPORTED', 'NONE'].includes(report.savingsStatus))
        throw new Error(
          'Answer the savings report for each included occurrence first',
        )
    }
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
      await db.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              ConditionCheck: conditionItem(
                tables.events,
                { id: item.id },
                item,
                ['savingsVersion', 'savingsStatus'],
              ),
            },
            {
              Update: updateItem(
                tables.progress,
                { userId, challengeId },
                state,
                { ...patch, updatedAt: new Date().toISOString() },
                [
                  'updatedAt',
                  'habitSlotsVersion',
                  'habitSlots',
                  'deferredLcaRequests',
                  'lcaShownForNodes',
                  'lcaFinalizedAt',
                ],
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
  throw new Error('Refresh and try again')
}

export async function assertHabitSlotReportsAnswered(
  state: any,
  tables: any,
  db = impactDb,
) {
  const slots = parseSlots(state?.habitSlots)
  if (!slots) return
  if (!slots.length || slots.some((slot) => !slot.checkInId))
    throw new Error('habit_occurrences_pending')
  const reports = await Promise.all(
    slotCheckInIds(state).map((id) => getItem(tables.events, { id }, db)),
  )
  if (
    reports.some(
      (report) =>
        !report ||
        report.userId !== state.userId ||
        !['REPORTED', 'NONE'].includes(report.savingsStatus),
    )
  )
    throw new Error('habit_lca_pending')
}
export async function resolveHabitSlotFinalReview(
  userId: string,
  challengeId: string,
  requestId: string,
  tables: any,
  db = impactDb,
) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const state = await getItem(tables.progress, { userId, challengeId }, db)
    if (!state) throw new Error('Challenge not found')
    await assertHabitSlotReportsAnswered(state, tables, db)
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
      await db.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Update: updateItem(
                tables.progress,
                { userId, challengeId },
                state,
                { ...patch, updatedAt: new Date().toISOString() },
                [
                  'updatedAt',
                  'habitSlotsVersion',
                  'habitSlots',
                  'deferredLcaRequests',
                  'lcaShownForNodes',
                  'lcaFinalizedAt',
                ],
              ),
            },
          ],
        }),
      )
      return
    } catch (error) {
      if (!retryConflict(error) || attempt === 4) throw error
    }
  }
}
