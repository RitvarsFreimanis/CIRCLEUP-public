import { createHash, randomUUID } from 'node:crypto'
import {
  GetCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb'
import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'

interface Progress {
  userId: string
  habitId: string
  totalCompletions: number
  currentStreak: number
  lastCheckInAt?: string | null
  customSecondsBetweenCheckIn?: number | null
  updatedAt?: string
}

interface CheckIn {
  id: string
  userId: string
  habitId: string
  occurredAt: string
  totalCompletions: number
  currentStreak: number
  intervalSeconds: number
  challengeIds: string[]
}

export async function recordCheckIn(
  client: DynamoDBDocumentClient,
  input: {
    userId: string
    habitId: string
    requestId?: string | null
    defaultInterval: number
    progressTable: string
    historyTable: string
    challengeIds?: string[]
    now?: number
  },
) {
  const { userId, habitId, progressTable, historyTable } = input
  const now = input.now ?? Date.now()
  if (!Number.isFinite(input.defaultInterval) || input.defaultInterval <= 0) {
    throw new Error('Habit check-in interval is not configured')
  }
  if (input.requestId && input.requestId.length > 128) {
    throw new Error('Invalid check-in request ID')
  }
  const id = createHash('sha256')
    .update(JSON.stringify([userId, habitId, input.requestId || randomUUID()]))
    .digest('hex')
  const eventKey = { TableName: historyTable, Key: { id }, ConsistentRead: true }
  const progressKey = {
    TableName: progressTable,
    Key: { userId, habitId },
    ConsistentRead: true,
  }
  const [eventResult, progressResult] = await Promise.all([
    client.send(new GetCommand(eventKey)),
    client.send(new GetCommand(progressKey)),
  ])
  const previous = progressResult.Item as Progress | undefined
  const recorded = eventResult.Item as CheckIn | undefined
  if (recorded) return { event: recorded, replayed: true }

  const interval = previous?.customSecondsBetweenCheckIn || input.defaultInterval
  if (!Number.isFinite(interval) || interval <= 0) {
    throw new Error('Habit check-in interval is not configured')
  }
  const last = previous?.lastCheckInAt ? Date.parse(previous.lastCheckInAt) : NaN
  const elapsed = (now - last) / 1000
  if (Number.isFinite(last) && elapsed < interval) {
    return { nextCheckInAt: new Date(last + interval * 1000).toISOString() }
  }
  const timestamp = new Date(now).toISOString()
  const event: CheckIn = {
    id, userId, habitId, occurredAt: timestamp,
    totalCompletions: (previous?.totalCompletions || 0) + 1,
    currentStreak: Number.isFinite(last) && elapsed <= interval * 2
      ? (previous?.currentStreak || 0) + 1 : 1,
    intervalSeconds: interval,
    challengeIds: [...new Set(input.challengeIds || [])],
  }
  const names: Record<string, string> = {
    '#total': 'totalCompletions', '#streak': 'currentStreak',
    '#last': 'lastCheckInAt', '#updated': 'updatedAt', '#created': 'createdAt',
    '#kind': '__typename',
  }
  const values: Record<string, unknown> = {
    ':total': event.totalCompletions, ':streak': event.currentStreak,
    ':now': timestamp, ':kind': 'UserHabitProgress',
  }
  let condition = 'attribute_not_exists(userId)'
  if (previous) {
    values[':previousTotal'] = previous.totalCompletions
    condition = '#total = :previousTotal'
    if (previous.lastCheckInAt) {
      values[':previousLast'] = previous.lastCheckInAt
      condition += ' AND #last = :previousLast'
    } else {
      condition += ' AND (attribute_not_exists(#last) OR #last = :empty)'
      values[':empty'] = null
    }
    if (previous.updatedAt) {
      values[':previousUpdated'] = previous.updatedAt
      condition += ' AND #updated = :previousUpdated'
    }
  }

  try {
    await client.send(new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: progressTable,
            Key: { userId, habitId },
            UpdateExpression: 'SET #total = :total, #streak = :streak, #last = :now, #updated = :now, #created = if_not_exists(#created, :now), #kind = :kind',
            ConditionExpression: condition,
            ExpressionAttributeNames: names,
            ExpressionAttributeValues: values,
          },
        },
        {
          Put: {
            TableName: historyTable,
            Item: { ...event, createdAt: timestamp, updatedAt: timestamp, __typename: 'HabitCheckIn' },
            ConditionExpression: 'attribute_not_exists(id)',
          },
        },
      ],
    }))
  } catch (error) {
    const result = await client.send(new GetCommand(eventKey))
    if (result.Item) return { event: result.Item as CheckIn, replayed: true }
    throw error
  }
  return { event, replayed: false }
}
