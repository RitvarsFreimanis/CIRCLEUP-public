import { reconcileHabitChallenge } from './habit-slots'
import { parseSlots } from './habit-slot-policy'
import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb'
import { getItem, impactDb, retryConflict, updateItem } from './impact-store'
import { confirmHabitSavings, linkId, tutorialCheckIn } from './habit-savings'
import {
  lcaRequests,
  resolvedLcaIds,
} from '../functions/progress-challenge/completion-actions'

export async function selectTutorialCheckIn(
  models: any,
  userId: string,
  input: {
    challengeId: string
    requestId: string
    checkInId: string
    expectedVersion: number
    expectedCheckInId?: string | null
  },
  tables: any,
  db = impactDb,
) {
  const { challengeId, requestId, checkInId } = input
  for (let attempt = 0; attempt < 5; attempt++) {
    const context = await tutorialCheckIn(
      models,
      userId,
      challengeId,
      requestId,
      tables,
      db,
    )
    if (!context) throw new Error('This task is not a tutorial')
    const { state, source, savedLink } = context
    if (parseSlots(state.habitSlots)) {
      const result = await reconcileHabitChallenge(
        models,
        userId,
        challengeId,
        tables,
        db,
        {
          slotIndex: 0,
          checkInId,
          expectedVersion: state.habitSlotsVersion || 0,
          expectedReportVersion: input.expectedVersion,
        },
      )
      return {
        checkInId,
        task:
          result.tasks.find((task: any) => task.aliases?.includes(requestId)) ||
          null,
      }
    }
    const item = await getItem(tables.events, { id: checkInId }, db)
    if (
      !item ||
      item.userId !== userId ||
      item.habitId !== state.selectedHabitId
    )
      throw new Error('Check-in not found for the selected habit')
    const personal = !!source.personalTaskId
    const taskTable = personal ? tables.personalTasks : tables.tasks
    const taskKey: Record<string, string> = source.personalTaskId
      ? { userId, personalTaskId: source.personalTaskId }
      : {
          userId,
          'taskCode#taskCountry#challengeId': `${source.code}#${source.country}#${challengeId}`,
        }
    const task = await getItem(taskTable, taskKey, db)
    if (
      !task &&
      source.nodeId !== state.currentNodeId &&
      !lcaRequests(state).some((r) => r.id === requestId) &&
      !resolvedLcaIds(state).includes(requestId)
    )
      throw new Error('Start this task before selecting an occurrence')
    if (
      savedLink?.confirmedByUser === true &&
      savedLink.checkInId === checkInId
    ) {
      if (
        ['REPORTED', 'NONE'].includes(item.savingsStatus) &&
        lcaRequests(state).some(
          (request) => request.id === requestId && request.context === 'task',
        )
      ) {
        await confirmHabitSavings(
          models,
          userId,
          challengeId,
          requestId,
          checkInId,
          tables,
          db,
          input.expectedVersion,
        )
      }
      return { checkInId, task: task || null }
    }
    if (state.lcaFinalizedAt)
      throw new Error('This challenge has been reviewed and is locked')
    if ((savedLink?.checkInId || null) !== (input.expectedCheckInId || null))
      throw new Error(
        'The selected occurrence changed. Refresh before choosing again.',
      )
    if ((item.savingsVersion || 0) !== input.expectedVersion)
      throw new Error(
        'The savings report changed. Refresh before selecting it.',
      )
    const answered = ['REPORTED', 'NONE'].includes(item.savingsStatus)
    const finalRequest = lcaRequests(state).find(
      (r) => r.id === requestId && r.context === 'completion',
    )
    const requests = lcaRequests(state).filter((r) => r.id !== requestId)
    if (finalRequest) requests.push(finalRequest)
    if (!answered && !finalRequest)
      requests.push({
        id: requestId,
        nodeId: source.nodeId || requestId,
        context: 'task',
        createdAt: new Date().toISOString(),
      })
    const resolved = resolvedLcaIds(state).filter((id) => id !== requestId)
    if (answered && !finalRequest) resolved.push(requestId)
    const now = new Date().toISOString()
    const patch = {
      completed: true,
      completedAt: task?.completedAt || now,
      updatedAt: now,
    }
    const newTask = {
      ...taskKey,
      ...(personal
        ? {}
        : { taskCode: source.code, taskCountry: source.country, challengeId }),
      __typename: personal ? 'PersonalTaskProgress' : 'UserTaskProgress',
      completedSteps: 0,
      createdAt: now,
      ...task,
      ...patch,
    }
    const id = linkId(userId, challengeId, requestId)
    const link = {
      ...savedLink,
      id,
      userId,
      challengeId,
      requestId,
      checkInId,
      confirmedByUser: true,
      __typename: 'HabitSavingsLink',
      createdAt: savedLink?.createdAt || now,
      updatedAt: now,
    }
    const transactions: any[] = [
      {
        Update: updateItem(
          tables.events,
          { id: item.id },
          item,
          {
            savingsVersion: (item.savingsVersion || 0) + 1,
            savingsChallengeIds: [
              ...new Set([...(item.savingsChallengeIds || []), challengeId]),
            ],
            updatedAt: now,
          },
          ['userId', 'habitId', 'savingsVersion', 'updatedAt'],
        ),
      },
      {
        Put: {
          TableName: tables.links,
          Item: link,
          ...(savedLink
            ? {
                ConditionExpression: '#event = :old AND #updated = :updated',
                ExpressionAttributeNames: {
                  '#event': 'checkInId',
                  '#updated': 'updatedAt',
                },
                ExpressionAttributeValues: {
                  ':old': savedLink.checkInId,
                  ':updated': savedLink.updatedAt,
                },
              }
            : { ConditionExpression: 'attribute_not_exists(id)' }),
        },
      },
      {
        Update: updateItem(
          tables.progress,
          { userId, challengeId },
          state,
          {
            explicitHabitLinks: true,
            deferredLcaRequests: requests,
            lcaShownForNodes: [...new Set(resolved)],
            updatedAt: now,
          },
          [
            'updatedAt',
            'selectedHabitId',
            'lcaFinalizedAt',
            'deferredLcaRequests',
            'lcaShownForNodes',
          ],
        ),
      },
      task
        ? {
            Update: updateItem(taskTable, taskKey, task, patch, [
              'updatedAt',
              'completed',
              'stepSubmissions',
            ]),
          }
        : {
            Put: {
              TableName: taskTable,
              Item: newTask,
              ConditionExpression: 'attribute_not_exists(userId)',
            },
          },
    ]
    // Serialize editing the old event against detaching it. Canonical products and
    // CO2 totals are untouched by either link operation.
    if (savedLink && savedLink.checkInId !== checkInId) {
      const old = await getItem(tables.events, { id: savedLink.checkInId }, db)
      if (old?.userId === userId)
        transactions.push({
          Update: updateItem(
            tables.events,
            { id: old.id },
            old,
            { savingsVersion: (old.savingsVersion || 0) + 1, updatedAt: now },
            ['savingsVersion', 'updatedAt'],
          ),
        })
    }
    try {
      await db.send(new TransactWriteCommand({ TransactItems: transactions }))
      return { checkInId, task: newTask }
    } catch (error) {
      if (!retryConflict(error) || attempt === 4) throw error
    }
  }
  throw new Error('Refresh and try again')
}
