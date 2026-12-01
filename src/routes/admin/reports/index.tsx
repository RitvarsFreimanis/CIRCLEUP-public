import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, Eye } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'
import { amplifyClient } from '@/utils/amplifyClient'
import { Button } from '@/components/atoms/Button'
import { FeedPost } from '@/components/organisms/FeedPost'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/Dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/Select.tsx'

const COUNTRIES = ['lv', 'gb', 'de', 'no']

type Report = Schema['Report']['type'] & {
  reporterName?: string
  storyData?: Schema['Story']['type'] | null
  eventData?: Schema['ChallengeGroupEvent']['type'] | null
}

export const Route = createFileRoute('/admin/reports/')({
  component: AdminReports,
})

function AdminReports() {
  const queryClient = useQueryClient()
  const [selectedResourceType, setSelectedResourceType] = useState<
    string | 'All'
  >('All')
  const [selectedCountry, setSelectedCountry] = useState<string | 'All'>('All')
  const [currentPage, setCurrentPage] = useState(1)
  const [nextToken, setNextToken] = useState<string | null | undefined>(
    undefined,
  )
  const [tokenHistory, setTokenHistory] = useState<
    Array<string | null | undefined>
  >([undefined])
  const [selectedReport, setSelectedReport] = useState<Report | null>(null)

  const { data: reportsData, isLoading } = useQuery({
    queryKey: [
      'admin-reports',
      selectedResourceType,
      selectedCountry,
      currentPage,
    ],
    queryFn: async () => {
      const filter: Record<string, unknown> = {}
      if (selectedResourceType !== 'All')
        filter.resourceType = { eq: selectedResourceType }
      if (selectedCountry !== 'All') filter.country = { eq: selectedCountry }
      const result = await amplifyClient.models.Report.list({
        filter,
        limit: 10000000,
        nextToken: tokenHistory[currentPage - 1],
      })

      const itemsWithReporter = await Promise.all(
        result.data.map(async (report) => {
          const reporterData = await report.reporter()

          let storyData = null
          if (report.resourceType === 'story' && report.resourceId) {
            try {
              const storyResult = await amplifyClient.models.Story.get({
                id: report.resourceId,
              })
              storyData = storyResult.data
            } catch (e) {
              console.error('Failed to fetch story:', e)
            }
          }

          let eventData = null
          if (report.resourceType === 'event' && report.resourceId) {
            try {
              const eventResult = await amplifyClient.models.ChallengeGroupEvent.get({
                id: report.resourceId,
              })
              eventData = eventResult.data
            } catch (e) {
              console.error('Failed to fetch event:', e)
            }
          }

          return {
            ...report,
            reporterName: reporterData.data?.name || 'Unknown',
            storyData,
            eventData,
          }

        }),
      )

      setNextToken(result.nextToken)
      return { items: itemsWithReporter, nextToken: result.nextToken }
    },
  })

  const reports = reportsData?.items || []
  const hasNextPage = !!reportsData?.nextToken

  const handleNextPage = () => {
    if (!hasNextPage) return
    const newTokenHistory = [...tokenHistory, nextToken]
    setTokenHistory(newTokenHistory)
    setCurrentPage(currentPage + 1)
  }

  const handleDeleteReportedResource = async (report: Report) => {
    if (!report.resourceId) return

    if (!confirm('Are you sure you want to delete the reported content?')) return

    try {
      if (report.resourceType === 'story') {
        await amplifyClient.models.Story.delete({ id: report.resourceId })
      }

      if (report.resourceType === 'event') {
        await amplifyClient.models.ChallengeGroupEvent.delete({
          id: report.resourceId,
        })
      }

      await amplifyClient.models.Report.delete({ id: report.id })

      toast.success('Reported content deleted successfully')
      setSelectedReport(null)
      queryClient.invalidateQueries({ queryKey: ['admin-reports'] })
      resetPagination()
    } catch (e) {
      console.error(e)
      toast.error('Failed to delete reported content')
    }
  }

  const handlePrevPage = () => {
    if (currentPage === 1) return
    setCurrentPage(currentPage - 1)
  }

  const resetPagination = () => {
    setCurrentPage(1)
    setNextToken(undefined)
    setTokenHistory([undefined])
  }

  const handleDeleteReport = async (id: string) => {
    if (!confirm('Are you sure you want to delete this report?')) return

    try {
      await amplifyClient.models.Report.delete({ id })
      toast.success('Report deleted successfully')
      setSelectedReport(null)
      queryClient.invalidateQueries({ queryKey: ['admin-reports'] })
      resetPagination()
    } catch (e) {
      console.error(e)
      toast.error('Failed to delete report')
    }
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold">Report Management</h2>
          <p className="text-gray-500 text-sm">View and manage user reports</p>
        </div>
        <div className="flex gap-2">
          <div className="w-48">
            <Select
              value={selectedResourceType}
              onValueChange={(v) => {
                setSelectedResourceType(v)
                resetPagination()
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Types</SelectItem>
                <SelectItem value="general">General</SelectItem>
                <SelectItem value="story">Story</SelectItem>
                <SelectItem value="event">Event</SelectItem>
                <SelectItem value="group">Group</SelectItem>
                <SelectItem value="user">User</SelectItem>
                <SelectItem value="comment">Comment</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="w-40">
            <Select
              value={selectedCountry}
              onValueChange={(v) => {
                setSelectedCountry(v)
                resetPagination()
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Filter by country" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Countries</SelectItem>
                {COUNTRIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c.toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-3">Resource Type</th>
                <th className="px-6 py-3">Resource ID</th>
                <th className="px-6 py-3">Reporter</th>
                <th className="px-6 py-3">Created</th>
                <th className="px-6 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={5} className="px-6 py-4 text-center">
                    Loading...
                  </td>
                </tr>
              )}
              {!isLoading && reports.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-4 text-center text-gray-500 "
                  >
                    No reports found
                  </td>
                </tr>
              )}
              {reports.map((report) => (
                <tr
                  key={report.id}
                  className="bg-white border-b hover:bg-gray-50 transition-colors"
                >
                  <td className="px-6 py-4">
                    <span className="text-xs font-bold uppercase bg-blue-50 text-blue-600 px-2 py-1 rounded">
                      {report.resourceType}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-mono text-xs text-gray-500 truncate max-w-[150px]">
                    {report.resourceId || 'N/A'}
                  </td>
                  <td className="px-6 py-4 text-gray-700">
                    {report.reporterName}
                  </td>
                  <td className="px-6 py-4 text-gray-500 text-xs">
                    {new Date(report.createdAt || '').toLocaleDateString(
                      'en-GB',
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <Button
                      variant="tertriary"
                      onClick={() => setSelectedReport(report)}
                      className="h-8 w-auto px-3 text-blue-600 hover:text-blue-800"
                    >
                      <Eye className="w-4 h-4 mr-1" />
                      View
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {reports.length > 0 && (
          <div className="px-6 py-4 border-t bg-gray-50 flex justify-between items-center">
            <div className="text-sm text-gray-600">
              Page {currentPage}
              {hasNextPage && ' of many'}
            </div>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={handlePrevPage}
                disabled={currentPage === 1}
                className="h-9 px-3"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>
              <Button
                variant="secondary"
                onClick={handleNextPage}
                disabled={!hasNextPage}
                className="h-9 px-3"
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog
        open={!!selectedReport}
        onOpenChange={() => setSelectedReport(null)}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Report Details</DialogTitle>
          </DialogHeader>

          {selectedReport && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold uppercase text-gray-400 tracking-wider">
                  Resource Type
                </label>
                <p className="mt-1 text-sm">
                  <span className="inline-block text-xs font-bold uppercase bg-blue-50 text-blue-600 px-2 py-1 rounded">
                    {selectedReport.resourceType}
                  </span>
                </p>
              </div>

              <div>
                <label className="text-xs font-bold uppercase text-gray-400 tracking-wider">
                  Resource ID
                </label>
                <p className="mt-1 text-sm font-mono text-gray-700">
                  {selectedReport.resourceId || 'N/A'}
                </p>
              </div>

              <div>
                <label className="text-xs font-bold uppercase text-gray-400 tracking-wider">
                  Reporter
                </label>
                <p className="mt-1 text-sm text-gray-700">
                  {selectedReport.reporterName + '  ' + selectedReport.reporterId}
                </p>
              </div>

              <div>
                <label className="text-xs font-bold uppercase text-gray-400 tracking-wider">
                  Created At
                </label>
                <p className="mt-1 text-sm text-gray-700">
                  {new Date(selectedReport.createdAt || '').toLocaleString()}
                </p>
              </div>

              {selectedReport.storyData && (
                <div>
                  <label className="text-xs font-bold uppercase text-gray-400 tracking-wider mb-2 block">
                    Reported Story
                  </label>
                  <div className="border border-gray-200 rounded-lg overflow-hidden bg-white">
                    <FeedPost story={selectedReport.storyData} ownedPost />
                  </div>
                </div>
              )}

              {selectedReport.eventData && (
                <div>
                  <label className="text-xs font-bold uppercase text-gray-400 tracking-wider mb-2 block">
                    Reported Event
                  </label>
                  <div className="border border-gray-200 rounded-lg p-4 bg-white">
                    <p className="font-bold">{selectedReport.eventData.title}</p>
                    <p className="text-sm text-gray-500">
                      {new Date(selectedReport.eventData.eventDateTime).toLocaleString()}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-bold uppercase text-gray-400 tracking-wider">
                  Report Content
                </label>
                <div className="mt-1 p-4 bg-gray-50 rounded-lg border">
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">
                    {selectedReport.content}
                  </p>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                {selectedReport.resourceId &&
                  ['story', 'event'].includes(selectedReport.resourceType || '') && (
                    <Button
                      onClick={() => handleDeleteReportedResource(selectedReport)}
                      variant="secondary"
                      className="flex-1 text-red-600 hover:bg-red-50"
                    >
                      Delete Reported Content
                    </Button>
                  )}

                <Button
                  onClick={() => handleDeleteReport(selectedReport.id)}
                  variant="secondary"
                  className="flex-1 text-red-600 hover:bg-red-50"
                >
                  Delete Report
                </Button>

                <Button
                  variant="secondary"
                  onClick={() => setSelectedReport(null)}
                  className="px-6 w-auto"
                >
                  Close
                </Button>
              </div>
            </div>
          )}


        </DialogContent>
      </Dialog>
    </div>
  )
}
