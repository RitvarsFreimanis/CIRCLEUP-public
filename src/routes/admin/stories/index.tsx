import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, Star } from 'lucide-react'
import { toast } from 'sonner'
import { useQuery } from '@tanstack/react-query'

import { amplifyClient } from '@/utils/amplifyClient'
import { Button } from '@/components/atoms/Button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/Select.tsx'

type StoryCategory =
  | 'General'
  | 'Food'
  | 'Electronics'
  | 'Textile'
  | 'Packaging'

export const Route = createFileRoute('/admin/stories/')({
  component: AdminStories,
})

const countryMap: Record<string, string> = {
  gb: 'United Kingdom',
  no: 'Norway',
  de: 'Germany',
  lv: 'Latvia',
}

function AdminStories() {
  const [selectedCategory, setSelectedCategory] = useState<
    StoryCategory | 'All'
  >('All')
  const [selectedCountry, setSelectedCountry] = useState<string>('All')
  const [currentPage, setCurrentPage] = useState(1)
  const [nextToken, setNextToken] = useState<string | null | undefined>(
    undefined,
  )
  const [tokenHistory, setTokenHistory] = useState<
    Array<string | null | undefined>
  >([undefined])

  const { data: storiesData, isLoading } = useQuery({
    queryKey: ['admin-stories', selectedCategory, selectedCountry, currentPage],
    queryFn: async () => {
      const filter: any = {}
      if (selectedCategory !== 'All') {
        filter.category = { eq: selectedCategory }
      }
      if (selectedCountry !== 'All') {
        filter.country = { eq: selectedCountry }
      }
      const result = await amplifyClient.models.Story.list({
        filter: Object.keys(filter).length > 0 ? filter : undefined,
        limit: 10000000,
        nextToken: tokenHistory[currentPage - 1],
      })
      setNextToken(result.nextToken)
      return { items: result.data, nextToken: result.nextToken }
    },
  })

  const stories = storiesData?.items || []
  const hasNextPage = !!storiesData?.nextToken

  const handleNextPage = () => {
    if (!hasNextPage) return
    const newTokenHistory = [...tokenHistory, nextToken]
    setTokenHistory(newTokenHistory)
    setCurrentPage(currentPage + 1)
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

  const handleToggleFeatured = async (id: string, currentStatus: boolean) => {
    try {
      await amplifyClient.models.Story.update({
        id,
        isFeatured: !currentStatus,
      })
      toast.success(
        currentStatus ? 'Removed from featured' : 'Added to featured',
      )
    } catch (e) {
      console.error(e)
      toast.error('Failed to update story')
    }
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold">Story Management</h2>
          <p className="text-gray-500 text-sm">Manage featured stories</p>
        </div>
        <div className="flex gap-3">
          <div className="w-48">
            <Select
              value={selectedCategory}
              onValueChange={(v) => {
                setSelectedCategory(v as StoryCategory | 'All')
                resetPagination()
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Filter by category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Categories</SelectItem>
                <SelectItem value="General">General</SelectItem>
                <SelectItem value="Food">Food</SelectItem>
                <SelectItem value="Electronics">Electronics</SelectItem>
                <SelectItem value="Textile">Textile</SelectItem>
                <SelectItem value="Packaging">Packaging</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="w-48">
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
                <SelectItem value="gb">United Kingdom</SelectItem>
                <SelectItem value="no">Norway</SelectItem>
                <SelectItem value="de">Germany</SelectItem>
                <SelectItem value="lv">Latvia</SelectItem>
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
                <th className="px-6 py-3">Text</th>
                <th className="px-6 py-3">Category</th>
                <th className="px-6 py-3">Country</th>
                <th className="px-6 py-3">Owner</th>
                <th className="px-6 py-3">Created</th>
                <th className="px-6 py-3 text-center">Featured</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={6} className="px-6 py-4 text-center">
                    Loading...
                  </td>
                </tr>
              )}
              {!isLoading && stories.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-4 text-center text-gray-500 py-12"
                  >
                    No stories found
                  </td>
                </tr>
              )}
              {stories.map((story) => (
                <tr
                  key={story.id}
                  className="bg-white border-b hover:bg-gray-50 transition-colors"
                >
                  <td className="px-6 py-4 font-medium text-gray-900 max-w-xs truncate">
                    {story.answer1}
                    {story.answer2}
                    {story.answer3}
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs font-bold uppercase bg-blue-50 text-blue-600 px-2 py-1 rounded">
                      {story.category}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs font-bold uppercase bg-green-50 text-green-600 px-2 py-1 rounded">
                      {story.country
                        ? countryMap[story.country] || story.country
                        : 'N/A'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-500 font-mono text-xs truncate max-w-[150px]">
                    {story.owner}
                  </td>
                  <td className="px-6 py-4 text-gray-500 text-xs">
                    {new Date(story.createdAt).toLocaleDateString('en-GB')}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <Button
                      variant="tertriary"
                      onClick={() =>
                        handleToggleFeatured(
                          story.id,
                          story.isFeatured || false,
                        )
                      }
                      className={`h-8 w-8 p-0 transition-colors ${story.isFeatured
                        ? 'text-yellow-500 hover:text-yellow-600'
                        : 'text-gray-300 hover:text-yellow-500'
                        }`}
                      title={
                        story.isFeatured
                          ? 'Remove from featured'
                          : 'Add to featured'
                      }
                    >
                      <Star
                        className={`w-5 h-5 ${story.isFeatured ? 'fill-current' : ''}`}
                      />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {stories.length > 0 && (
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
    </div>
  )
}
