import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { amplifyClient } from '@/utils/amplifyClient'

export const Route = createFileRoute('/admin/smartbin/')({
  component: RouteComponent,
})

const getMonthIndex = (monthText: string): number | undefined => {
  const monthMap: Record<string, number> = {
    Jan: 0,
    Feb: 1,
    Mar: 2,
    Apr: 3,
    May: 4,
    Jun: 5,
    Jul: 6,
    Aug: 7,
    Sep: 8,
    Oct: 9,
    Nov: 10,
    Dec: 11,
  }

  return monthMap[monthText]
}

const getWeekTimestamp = (weekLabel: string): number => {
  const match = weekLabel.match(/^Week of (\d{1,2}) ([A-Za-z]{3})$/)

  if (!match) {
    console.warn('Could not parse week label:', weekLabel)
    return Number.MAX_SAFE_INTEGER
  }

  const day = Number(match[1])
  const month = getMonthIndex(match[2])

  if (month === undefined) {
    console.warn('Could not parse month in week label:', weekLabel)
    return Number.MAX_SAFE_INTEGER
  }

  const year = new Date().getFullYear()

  return new Date(year, month, day).getTime()
}

const fetchAllSmartBins = async () => {
  const allBins: Array<any> = []
  let nextToken: string | null | undefined = undefined

  do {
    const result = await amplifyClient.models.SmartBin.list({
      limit: 1000,
      nextToken,
    })

    if (result.errors) {
      throw result.errors
    }

    allBins.push(...(result.data ?? []))
    nextToken = result.nextToken
  } while (nextToken)

  return allBins
}

function RouteComponent() {
  const [isExporting, setIsExporting] = useState(false)

  const handleExport = async () => {
    setIsExporting(true)
    try {
      const bins = await fetchAllSmartBins()

      if (bins.length === 0) {
        toast.error('No SmartBin data found')
        return
      }

      const metricsMap = new Map<
        string,
        Array<{ date: string; weight: number }>
      >()
      const allWeeks = new Set<string>()
      const batchSize = 10

      for (let i = 0; i < bins.length; i += batchSize) {
        const batch = bins.slice(i, i + batchSize)

        await Promise.all(
          batch.map(async (bin) => {
            try {
              const metricsResult = await amplifyClient.queries.getSmartbinMetrics({
                binId: bin.id,
                timeRange: 'all',
              })

              console.log('EXPORT METRICS RESULT:', {
                binId: bin.id,
                success: metricsResult.data?.success,
                error: metricsResult.data?.error,
                data: metricsResult.data?.data,
              })

              if (metricsResult.data?.success && metricsResult.data.data) {
                const data = Array.isArray(metricsResult.data.data)
                  ? metricsResult.data.data
                  : typeof metricsResult.data.data === 'string'
                    ? JSON.parse(metricsResult.data.data)
                    : []

                metricsMap.set(bin.id, data)
                data.forEach((d: { date: string }) => allWeeks.add(d.date))
              }
            } catch (error) {
              console.error(`Failed to fetch metrics for bin ${bin.id}:`, error)
            }
          }),
        )
      }

      const sortedWeeks = Array.from(allWeeks).sort(
        (a, b) => getWeekTimestamp(a) - getWeekTimestamp(b),
      )

      downloadCSV(bins, metricsMap, sortedWeeks)
    } catch (error) {
      console.error('Export error:', error)
      toast.error('An error occurred while exporting')
    } finally {
      setIsExporting(false)
    }
  }

  const downloadCSV = (
    data: Array<any>,
    metricsMap: Map<string, Array<{ date: string; weight: number }>>,
    weeks: Array<string>,
  ) => {
    const baseHeaders = [
      'id',
      'householdId',
      'name',
      'category',
      'createdAt',
      'updatedAt',
    ]
    const headers = [...baseHeaders, ...weeks]

    const rows: Array<Array<string>> = []
    rows.push(headers)

    data.forEach((bin) => {
      const baseValues = baseHeaders.map((key) => {
        const value = bin[key]
        if (value === null || value === undefined) return ''
        if (typeof value === 'object') return JSON.stringify(value)
        return String(value)
      })

      const metrics = metricsMap.get(bin.id) || []
      const metricsLookup = new Map(
        metrics.map((m: { date: string; weight: number }) => [
          m.date,
          m.weight,
        ]),
      )

      const weekValues = weeks.map((week) =>
        String(metricsLookup.get(week) ?? 0),
      )

      rows.push([...baseValues, ...weekValues])
    })

    const csvContent = rows
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','),
      )
      .join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute(
      'download',
      `smartbin_data_${new Date().toISOString().split('T')[0]}.csv`,
    )
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    toast.success(`CSV downloaded (${data.length} records)`)
  }

  return (
    <div className="flex flex-col gap-8 pt-24 items-center">
      <div className="shadow-5 rounded-2xl p-7 flex flex-col gap-7 w-[480px]">
        <div className="flex flex-col gap-2">
          <Text variant="h4" mobileVariant="h3" className="text-black!">
            Export SmartBin Data
          </Text>
          <Text variant="small">
            Download all SmartBin data with weekly weight metrics as CSV
          </Text>
        </div>
        <Button onClick={handleExport} disabled={isExporting}>
          {isExporting ? (
            <div className="flex items-center gap-2">
              <LoadingSpinner />
              Downloading...
            </div>
          ) : (
            'Download CSV'
          )}
        </Button>
      </div>
    </div>
  )
}
