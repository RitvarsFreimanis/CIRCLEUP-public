import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb'

const dynamoClient = new DynamoDBClient({
  region: 'eu-central-1',
})
const docClient = DynamoDBDocumentClient.from(dynamoClient)

const TABLE_NAME = 'YOUR_SMARTBIN_DATA_TABLE'

type TimeRange = 'daily' | 'weekly' | 'monthly' | 'all' | 'lastEntry'

interface DataPoint {
  createdAt: string
  Weight: number
}

export const handler = async (event: any) => {
  const { binId, timeRange = 'daily' } = event.arguments as {
    binId: string
    timeRange: TimeRange
  }

  try {
    const pastTime = new Date()

    if (timeRange === 'lastEntry') {
      const result = await docClient.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          IndexName: 'binID-createdAt-index',
          KeyConditionExpression: 'binID = :binID',
          ExpressionAttributeValues: {
            ':binID': binId,
          },
          ProjectionExpression: 'createdAt, Weight',
          ScanIndexForward: false,
          Limit: 1,
        }),
      )

      const latest = result.Items?.[0] as DataPoint | undefined

      return {
        success: true,
        data: latest
          ? [
            {
              createdAt: latest.createdAt,
              weight: Math.max(0, latest.Weight || 0),
            },
          ]
          : [],
      }
    }

    if (timeRange === 'daily') {
      pastTime.setDate(pastTime.getDate() - 7)
    } else if (timeRange === 'weekly') {
      pastTime.setDate(pastTime.getDate() - 56)
    } else if (timeRange === 'monthly') {
      pastTime.setDate(pastTime.getDate() - 180)
    } else if (timeRange === 'all') {
      pastTime.setFullYear(2020, 0, 1)
    }

    const queryParams = {
      TableName: TABLE_NAME,
      IndexName: 'binID-createdAt-index',
      KeyConditionExpression: 'binID = :binID AND createdAt >= :pastTime',
      ExpressionAttributeValues: {
        ':binID': binId,
        ':pastTime': pastTime.toISOString(),
      },
      ProjectionExpression: 'createdAt, Weight',
      ScanIndexForward: true,
    }

    const result = await docClient.send(new QueryCommand(queryParams))
    const measurements = (result.Items || []) as Array<DataPoint>

    if (measurements.length === 0) {
      return {
        success: true,
        data: [],
      }
    }

    const measurementsWithDeltas = calculateWeightDeltas(measurements)

    let aggregatedData: Array<{ date: string; weight: number }>

    if (timeRange === 'daily') {
      aggregatedData = aggregateDailyData(measurementsWithDeltas)
    } else if (timeRange === 'monthly') {
      aggregatedData = aggregateMonthlyData(measurementsWithDeltas)
    } else {
      aggregatedData = aggregateWeeklyData(measurementsWithDeltas)
    }

    return {
      success: true,
      data: aggregatedData,
    }
  } catch (error) {
    console.error('Error fetching SmartBin metrics:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      data: null,
    }
  }
}

interface MeasurementWithDelta extends DataPoint {
  delta: number
}

function calculateWeightDeltas(
  measurements: Array<DataPoint>,
): Array<MeasurementWithDelta> {
  if (measurements.length === 0) {
    return []
  }

  const result: Array<MeasurementWithDelta> = []
  let previousWeight = 0

  for (const measurement of measurements) {
    const currentWeight = Math.max(0, measurement.Weight || 0)
    const delta = Math.max(0, currentWeight - previousWeight)

    result.push({
      ...measurement,
      delta,
    })

    previousWeight = currentWeight
  }

  return result
}

function aggregateDailyData(
  measurements: Array<MeasurementWithDelta>,
): Array<{ date: string; weight: number }> {
  const dailyMap = new Map<string, number>()

  for (const m of measurements) {
    const date = new Date(m.createdAt)
    const dateKey = date.toISOString().split('T')[0]

    const currentWeight = dailyMap.get(dateKey) || 0
    dailyMap.set(dateKey, currentWeight + m.delta)
  }

  const result = Array.from(dailyMap.entries())
    .map(([date, weight]) => ({
      date: formatDailyDate(date),
      weight: Number((weight / 1000).toFixed(2)),
    }))
    .sort((a, b) => a.date.localeCompare(b.date))

  return fillMissingDays(result, 7)
}

function aggregateWeeklyData(
  measurements: Array<MeasurementWithDelta>,
): Array<{ date: string; weight: number }> {
  const weeklyMap = new Map<string, { weight: number; startDate: Date }>()

  for (const m of measurements) {
    const date = new Date(m.createdAt)
    const weekStart = getWeekStart(date)
    const weekKey = weekStart.toISOString().split('T')[0]

    if (!weeklyMap.has(weekKey)) {
      weeklyMap.set(weekKey, { weight: 0, startDate: weekStart })
    }

    const current = weeklyMap.get(weekKey)!
    current.weight += m.delta
  }

  const result = Array.from(weeklyMap.values())
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
    .map((data) => ({
      date: formatWeeklyDate(data.startDate),
      weight: Number((data.weight / 1000).toFixed(2)),
    }))

  return result
}

function aggregateMonthlyData(
  measurements: Array<MeasurementWithDelta>,
): Array<{ date: string; weight: number }> {
  const monthlyMap = new Map<string, number>()

  for (const m of measurements) {
    const date = new Date(m.createdAt)
    const monthKey = `${date.getFullYear()}-${String(
      date.getMonth() + 1,
    ).padStart(2, '0')}`

    const currentWeight = monthlyMap.get(monthKey) || 0
    monthlyMap.set(monthKey, currentWeight + m.delta)
  }

  const result = Array.from(monthlyMap.entries())
    .sort(([monthKeyA], [monthKeyB]) => monthKeyA.localeCompare(monthKeyB))
    .map(([monthKey, weight]) => ({
      date: formatMonthlyDate(monthKey),
      weight: Number((weight / 1000).toFixed(2)),
    }))

  return result
}



function getWeekStart(date: Date): Date {
  const day = date.getDay()
  const diff = date.getDate() - day
  const weekStart = new Date(date)
  weekStart.setDate(diff)
  weekStart.setHours(0, 0, 0, 0)
  return weekStart
}



function formatDailyDate(isoDate: string): string {
  const date = new Date(isoDate)
  const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
  return date.toLocaleDateString('en-GB', options)
}

function formatWeeklyDate(weekStart: Date): string {
  const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
  return `Week of ${weekStart.toLocaleDateString('en-GB', options)}`
}

function formatMonthlyDate(monthKey: string): string {
  const [year, month] = monthKey.split('-')
  const date = new Date(Number(year), Number(month) - 1, 1)
  const options: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' }
  return date.toLocaleDateString('en-GB', options)
}

function fillMissingDays(
  data: Array<{ date: string; weight: number }>,
  days: number,
): Array<{ date: string; weight: number }> {
  const result: Array<{ date: string; weight: number }> = []
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const dataMap = new Map(data.map((d) => [d.date, d.weight]))

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today)
    date.setDate(date.getDate() - i)
    const dateStr = date.toISOString().split('T')[0]
    const formattedDate = formatDailyDate(dateStr)

    result.push({
      date: formattedDate,
      weight: dataMap.get(formattedDate) || 0,
    })
  }

  return result
}
