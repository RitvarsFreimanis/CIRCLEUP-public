import { parseSlots, slotCheckInIds } from './habit-slot-policy'
import { QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb'
import { conditionItem, getItem, impactDb } from './impact-store'

// Final reviews protect their referenced source reports. Active challenge
// conditions serialize source edits against slot changes and finalization.
export async function reportProtection(item: any, tables: any, db = impactDb) {
  const links: any[] = []
  let cursor: any
  do {
    const page = await db.send(
      new ScanCommand({
        TableName: tables.links,
        ConsistentRead: true,
        FilterExpression: 'userId = :user AND checkInId = :event',
        ExpressionAttributeValues: { ':user': item.userId, ':event': item.id },
        ExclusiveStartKey: cursor,
      }),
    )
    links.push(...(page.Items || []))
    cursor = page.LastEvaluatedKey
  } while (cursor)
  const owned = links.filter(
    (row) => row.userId === item.userId && row.checkInId === item.id,
  )
  const candidates = new Set<string>([
    ...(item.challengeIds || []),
    ...(item.savingsChallengeIds || []),
    ...owned.map((row) => row.challengeId),
  ])
  const states = new Map<string, any>()
  let stateCursor: any
  do {
    const page = await db.send(
      new QueryCommand({
        TableName: tables.progress,
        ConsistentRead: true,
        KeyConditionExpression: 'userId = :user',
        ExpressionAttributeValues: { ':user': item.userId },
        ExclusiveStartKey: stateCursor,
      }),
    )
    for (const state of page.Items || [])
      if (
        state.userId === item.userId &&
        (state.selectedHabitId === item.habitId ||
          slotCheckInIds(state).includes(item.id))
      ) {
        states.set(state.challengeId, state)
        candidates.add(state.challengeId)
      }
    stateCursor = page.LastEvaluatedKey
  } while (stateCursor)
  const checks: any[] = []
  let locked = false
  for (const challengeId of candidates) {
    const state =
      states.get(challengeId) ||
      (await getItem(tables.progress, { userId: item.userId, challengeId }, db))
    if (!state) continue
    const modern = parseSlots(state.habitSlots)
    const explicit = modern
      ? slotCheckInIds(state).includes(item.id)
      : owned.some(
          (link) =>
            link.challengeId === challengeId && link.confirmedByUser === true,
        )
    const legacyFinal =
      !!state.lcaFinalizedAt &&
      state.explicitHabitLinks !== true &&
      ((item.challengeIds || []).includes(challengeId) ||
        (item.savingsChallengeIds || []).includes(challengeId) ||
        owned.some((link) => link.challengeId === challengeId))
    if (modern) {
      if (
        !explicit &&
        !(state.active && state.selectedHabitId === item.habitId)
      )
        continue
    } else if (!explicit && !legacyFinal) {
      if (
        state.lcaFinalizedAt ||
        !(state.active && state.selectedHabitId === item.habitId)
      )
        continue
    }
    if (state.lcaFinalizedAt && (!modern || explicit)) locked = true
    checks.push(
      conditionItem(
        tables.progress,
        { userId: item.userId, challengeId },
        state,
        [
          'updatedAt',
          'active',
          'pendingLca',
          'deferredLcaRequests',
          'lcaFinalizedAt',
          'explicitHabitLinks',
          'habitSlots',
          'habitSlotsVersion',
        ],
      ),
    )
  }
  return { locked, checks }
}
