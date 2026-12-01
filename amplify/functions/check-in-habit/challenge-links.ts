import { QueryCommand } from '@aws-sdk/lib-dynamodb'
import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'

// The compound primary key starts with userId. A consistent base-table query
// sees a newly selected challenge habit immediately, before the check-in is saved.
export async function habitChallengeIds(
  db: DynamoDBDocumentClient,
  table: string,
  userId: string,
  habitId: string,
) {
  const ids: string[] = []
  let cursor: Record<string, any> | undefined
  do {
    const page = await db.send(
      new QueryCommand({
        TableName: table,
        ConsistentRead: true,
        KeyConditionExpression: 'userId = :user',
        FilterExpression: 'selectedHabitId = :habit AND active = :active',
        ExpressionAttributeValues: {
          ':user': userId,
          ':habit': habitId,
          ':active': true,
        },
        ExclusiveStartKey: cursor,
      }),
    )
    for (const row of page.Items || [])
      if (
        row.userId === userId &&
        row.selectedHabitId === habitId &&
        row.active
      )
        ids.push(row.challengeId)
    cursor = page.LastEvaluatedKey
  } while (cursor)
  return [...new Set(ids)]
}
