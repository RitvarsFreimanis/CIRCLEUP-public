import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import {
  DynamoDBDocumentClient,
  GetCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb'
import { savingsTotal, domainTotals } from './lca-calculation'

export const impactDb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
})
export const getItem = async (
  table: string,
  key: Record<string, string>,
  db = impactDb,
) =>
  (
    await db.send(
      new GetCommand({ TableName: table, Key: key, ConsistentRead: true }),
    )
  ).Item

// Conditions include null/absent values, so pre-stage-2 records need no migration.
export function updateItem(
  table: string,
  key: Record<string, string>,
  previous: any,
  patch: any,
  watched: string[],
) {
  const names: Record<string, string> = {}
  const values: Record<string, any> = {}
  const conditions = ['attribute_exists(#pk)']
  names['#pk'] = Object.keys(key)[0]
  watched.forEach((field, index) => {
    names[`#w${index}`] = field
    if (previous[field] === undefined)
      conditions.push(`attribute_not_exists(#w${index})`)
    else {
      values[`:w${index}`] = previous[field]
      conditions.push(`#w${index} = :w${index}`)
    }
  })
  const assignments = Object.entries(patch).map(([field, value], index) => {
    names[`#s${index}`] = field
    values[`:s${index}`] = value
    return `#s${index} = :s${index}`
  })
  return {
    TableName: table,
    Key: key,
    UpdateExpression: `SET ${assignments.join(', ')}`,
    ConditionExpression: conditions.join(' AND '),
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
  }
}

export function conditionItem(
  table: string,
  key: Record<string, string>,
  previous: any,
  watched: string[],
) {
  const { UpdateExpression, ...condition } = updateItem(
    table,
    key,
    previous,
    {},
    watched,
  )
  return condition
}

const categoryFields: Record<string, string> = {
  Food: 'co2AvoidedFood',
  Textile: 'co2AvoidedTextile',
  Packaging: 'co2AvoidedPackaging',
  Electronics: 'co2AvoidedElectronics',
}
export const retryConflict = (error: any) =>
  error?.name === 'TransactionCanceledException' ||
  error?.name === 'ConditionalCheckFailedException'

// Source report and profile totals commit together. The profile version serializes
// concurrent habit/challenge submissions without an eventually-consistent list scan.
export async function commitImpact(input: {
  db?: typeof impactDb
  sourceTable: string
  sourceKey: Record<string, string>
  profileTable: string
  userId: string
  prepare: (source: any) => Promise<{
    patch: any
    watched: string[]
    checks?: any[]
    oldEntries: unknown
    oldDomain: string
    entries: unknown
    domain: string
  }>
}) {
  const db = input.db || impactDb
  for (let attempt = 0; attempt < 6; attempt++) {
    const [source, profile] = await Promise.all([
      getItem(input.sourceTable, input.sourceKey, db),
      getItem(input.profileTable, { id: input.userId }, db),
    ])
    if (!source || !profile) throw new Error('Report or profile not found')
    const prepared = await input.prepare(source)
    const oldTotal = savingsTotal(prepared.oldEntries)
    const newTotal = savingsTotal(prepared.entries)
    const patch: Record<string, any> = {
      totalCo2Avoided: Math.max(
        0,
        (profile.totalCo2Avoided || 0) + newTotal - oldTotal,
      ),
      impactVersion: (profile.impactVersion || 0) + 1,
      updatedAt: new Date().toISOString(),
    }
    const oldDomains = domainTotals(prepared.oldEntries, prepared.oldDomain)
    const newDomains = domainTotals(prepared.entries, prepared.domain)
    for (const [category, field] of Object.entries(categoryFields)) {
      const delta = (newDomains[category] || 0) - (oldDomains[category] || 0)
      if (delta) patch[field] = Math.max(0, (profile[field] || 0) + delta)
    }
    try {
      await db.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Update: updateItem(
                input.sourceTable,
                input.sourceKey,
                source,
                prepared.patch,
                prepared.watched,
              ),
            },
            ...(prepared.checks || []).map((check) => ({
              ConditionCheck: check,
            })),
            {
              Update: updateItem(
                input.profileTable,
                { id: input.userId },
                profile,
                patch,
                [
                  'impactVersion',
                  'totalCo2Avoided',
                  ...Object.keys(patch).filter((key) =>
                    key.startsWith('co2Avoided'),
                  ),
                ],
              ),
            },
          ],
        }),
      )
      return { ...source, ...prepared.patch }
    } catch (error) {
      if (!retryConflict(error) || attempt === 5) throw error
    }
  }
  throw new Error('Please refresh and try again')
}
