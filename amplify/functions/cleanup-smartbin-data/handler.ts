import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import {
    DynamoDBDocumentClient,
    QueryCommand,
    BatchWriteCommand,
} from '@aws-sdk/lib-dynamodb'

const dynamoClient = new DynamoDBClient({
    region: 'eu-central-1',
})

const docClient = DynamoDBDocumentClient.from(dynamoClient)

const SMARTBIN_DATA_TABLE_NAME =
    'YOUR_SMARTBIN_DATA_TABLE'

type CleanupRange = 'hour' | 'day' | 'week' | 'all'

function getFromDate(range: CleanupRange): string | null {
    const date = new Date()

    if (range === 'hour') {
        date.setHours(date.getHours() - 1)
        return date.toISOString()
    }

    if (range === 'day') {
        date.setDate(date.getDate() - 1)
        return date.toISOString()
    }

    if (range === 'week') {
        date.setDate(date.getDate() - 7)
        return date.toISOString()
    }

    return null
}

async function batchDeleteWithRetry(requestItems: any, retries = 5) {
    let unprocessedItems = requestItems

    for (let attempt = 0; attempt <= retries; attempt++) {
        const result = await docClient.send(
            new BatchWriteCommand({
                RequestItems: unprocessedItems,
            }),
        )

        unprocessedItems = result.UnprocessedItems || {}

        const stillHasUnprocessed = Object.keys(unprocessedItems).some(
            (tableName) => unprocessedItems[tableName]?.length > 0,
        )

        if (!stillHasUnprocessed) return

        await new Promise((resolve) =>
            setTimeout(resolve, Math.pow(2, attempt) * 100),
        )
    }

    throw new Error('Failed to delete all SmartBinData rows after retries')
}

async function deleteSmartBinDataRows(binID: string, range: CleanupRange) {
    let lastEvaluatedKey: Record<string, any> | undefined
    let deletedCount = 0

    const fromDate = getFromDate(range)

    do {
        const queryParams = fromDate
            ? {
                TableName: SMARTBIN_DATA_TABLE_NAME,
                IndexName: 'binID-createdAt-index',
                KeyConditionExpression:
                    'binID = :binID AND createdAt >= :fromDate',
                ExpressionAttributeValues: {
                    ':binID': binID,
                    ':fromDate': fromDate,
                },
                ProjectionExpression: 'id',
                ExclusiveStartKey: lastEvaluatedKey,
            }
            : {
                TableName: SMARTBIN_DATA_TABLE_NAME,
                IndexName: 'binID-createdAt-index',
                KeyConditionExpression: 'binID = :binID',
                ExpressionAttributeValues: {
                    ':binID': binID,
                },
                ProjectionExpression: 'id',
                ExclusiveStartKey: lastEvaluatedKey,
            }

        const result = await docClient.send(new QueryCommand(queryParams))
        const items = result.Items || []

        for (let i = 0; i < items.length; i += 25) {
            const chunk = items.slice(i, i + 25)

            if (chunk.length === 0) continue

            await batchDeleteWithRetry({
                [SMARTBIN_DATA_TABLE_NAME]: chunk.map((item) => ({
                    DeleteRequest: {
                        Key: { id: item.id },
                    },
                })),
            })

            deletedCount += chunk.length
        }

        lastEvaluatedKey = result.LastEvaluatedKey
    } while (lastEvaluatedKey)

    return deletedCount
}

export const handler = async (event: any) => {
    console.log('Cleanup SmartBinData event:', JSON.stringify(event))

    for (const record of event.Records || []) {
        const body = JSON.parse(record.body)
        const binID = body.binID
        const range: CleanupRange = body.range || 'all'

        if (!binID) {
            console.warn('Missing binID in cleanup message:', body)
            continue
        }

        if (!['hour', 'day', 'week', 'all'].includes(range)) {
            console.warn('Invalid cleanup range:', range)
            continue
        }

        const deletedCount = await deleteSmartBinDataRows(binID, range)

        console.log(
            `Deleted ${deletedCount} SmartBinData rows for binID ${binID}, range ${range}`,
        )
    }

    return {
        success: true,
    }
}