import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import {
  buildSingleUserRows,
  buildBatchRowsForUserData,
  buildBatchWorkbook,
  rowsToCsv,
} from '@/utils/userDataExport'
import type { UserData, BatchResult } from '@/utils/userDataExport'

import { Button } from '@/components/atoms/Button'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { amplifyClient } from '@/utils/amplifyClient'

export const Route = createFileRoute('/admin/userdata/')({
  component: RouteComponent,
})

function RouteComponent() {
  const [projectId, setProjectId] = useState('')
  const [isSearching, setIsSearching] = useState(false)

  const [batchFile, setBatchFile] = useState<File | null>(null)
  const [batchProjectIds, setBatchProjectIds] = useState<string[]>([])
  const [isBatchDownloading, setIsBatchDownloading] = useState(false)

  const downloadCSV = (userData: UserData, currentProjectId: string) => {
    const rows = buildSingleUserRows(userData)

    const csvContent = rowsToCsv(rows)

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)

    link.setAttribute('href', url)
    link.setAttribute(
      'download',
      `user_data_${currentProjectId.replaceAll('@', '_at_')}_${
        new Date().toISOString().split('T')[0]
      }.csv`,
    )
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    toast.success('CSV downloaded')
  }

  const downloadBatchExcel = (results: BatchResult[]) => {
    const workbook = buildBatchWorkbook(results)

    XLSX.writeFile(
      workbook,
      `user_data_batch_${new Date().toISOString().split('T')[0]}.xlsx`,
    )

    toast.success('Excel file downloaded')
  }

  const downloadBatchCSV = (results: BatchResult[]) => {
    const rows: Array<Array<string>> = []
    rows.push(['Project ID', 'Status', 'Section', 'Field', 'Value'])

    results.forEach((result) => {
      if (!result.success) {
        rows.push([
          result.projectId,
          'FAILED',
          'ERROR',
          'message',
          result.error,
        ])
        rows.push([])
        return
      }

      rows.push(...buildBatchRowsForUserData(result.data, result.projectId))
      rows.push([])
    })

    const csvContent = rowsToCsv(rows)

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)

    link.setAttribute('href', url)
    link.setAttribute(
      'download',
      `user_data_batch_${new Date().toISOString().split('T')[0]}.csv`,
    )
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    toast.success('Batch CSV downloaded')
  }

  const fetchUserDataByProjectId = async (
    currentProjectId: string,
  ): Promise<BatchResult> => {
    try {
      const result = await amplifyClient.mutations.getUserData({
        projectId: currentProjectId.trim(),
      })

      if (result.errors?.length) {
        console.error(result.errors)
        return {
          projectId: currentProjectId,
          success: false,
          error: 'Failed to fetch user data',
        }
      }

      if (!result.data?.success) {
        return {
          projectId: currentProjectId,
          success: false,
          error: result.data?.error || 'User not found',
        }
      }

      const parsedData =
        typeof result.data.data === 'string'
          ? JSON.parse(result.data.data)
          : result.data.data

      if (parsedData?.exportSchemaVersion !== 2)
        return {
          projectId: currentProjectId,
          success: false,
          error:
            'Backend update required: this export does not yet include behaviour check-ins and LCA. Deploy the update, then retry.',
        }

      return {
        projectId: currentProjectId,
        success: true,
        data: parsedData as UserData,
      }
    } catch (error) {
      console.error('Search error:', error)
      return {
        projectId: currentProjectId,
        success: false,
        error: 'An error occurred while searching',
      }
    }
  }

  const handleSearch = async () => {
    setIsSearching(true)
    try {
      const result = await fetchUserDataByProjectId(projectId.trim())

      if (!result.success) {
        toast.error(result.error)
        return
      }

      downloadCSV(result.data, projectId.trim())
    } finally {
      setIsSearching(false)
    }
  }

  const parseProjectIdsFromFile = async (file: File) => {
    const text = await file.text()

    const ids = Array.from(
      new Set(
        text
          .split(/[\n,;\t\r]+/g)
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    )

    return ids
  }

  const handleBatchFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0] || null
    setBatchFile(file)

    if (!file) {
      setBatchProjectIds([])
      return
    }

    try {
      const ids = await parseProjectIdsFromFile(file)
      setBatchProjectIds(ids)

      if (ids.length === 0) {
        toast.error('No project IDs found in file')
      } else {
        toast.success(`Loaded ${ids.length} project ID(s)`)
      }
    } catch (error) {
      console.error(error)
      toast.error('Failed to read file')
      setBatchProjectIds([])
    }
  }

  const handleBatchDownload = async () => {
    if (batchProjectIds.length === 0) {
      toast.error('No project IDs loaded')
      return
    }

    setIsBatchDownloading(true)
    try {
      const results: BatchResult[] = []

      for (const id of batchProjectIds) {
        const result = await fetchUserDataByProjectId(id)
        results.push(result)
      }

      downloadBatchExcel(results)
    } finally {
      setIsBatchDownloading(false)
    }
  }

  return (
    <div className="flex flex-col gap-8 pt-24 items-center pb-12">
      <div className="shadow-5 rounded-2xl p-7 flex flex-col gap-7 w-[480px]">
        <div className="flex flex-col gap-2">
          <Text variant="h4" mobileVariant="h3" className="text-black!">
            Export User Data
          </Text>
          <Text variant="small">
            Enter a user&apos;s project ID to download all their data as CSV
          </Text>
        </div>

        <div className="flex flex-col gap-3">
          <input
            type="text"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !isSearching) {
                handleSearch()
              }
            }}
            placeholder="Enter user project ID"
            className="px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
            disabled={isSearching}
          />

          <Button
            onClick={handleSearch}
            disabled={isSearching || !projectId.trim()}
          >
            {isSearching ? (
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

      <div className="shadow-5 rounded-2xl p-7 flex flex-col gap-7 w-[480px]">
        <div className="flex flex-col gap-2">
          <Text variant="h4" mobileVariant="h3" className="text-black!">
            Export Multiple Users
          </Text>
          <Text variant="small">
            Upload a TXT or CSV file containing project IDs separated by commas,
            semicolons, tabs, or line breaks
          </Text>
        </div>

        <div className="flex flex-col gap-3">
          <input
            type="file"
            accept=".txt,.csv"
            onChange={handleBatchFileChange}
            disabled={isBatchDownloading}
            className="px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
          />

          {batchFile && (
            <Text variant="small">
              File: {batchFile.name} · IDs found: {batchProjectIds.length}
            </Text>
          )}

          <Button
            onClick={handleBatchDownload}
            disabled={isBatchDownloading || batchProjectIds.length === 0}
          >
            {isBatchDownloading ? (
              <div className="flex items-center gap-2">
                <LoadingSpinner />
                Downloading batch...
              </div>
            ) : (
              'Download Excel'
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
