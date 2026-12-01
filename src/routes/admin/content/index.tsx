import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/Select.tsx'
import { amplifyClient } from '@/utils/amplifyClient'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { Checkbox } from '@/components/atoms/Checkbox'

export const Route = createFileRoute('/admin/content/')({
  component: ContentDashboard,
})

const CONTENT_TYPES = [
  'ContentArticle',
  'ContentTask',
  'ContentQuiz',
  'ContentLca',
  'ContentNarrative',
  'ContentDiagnosticQuiz',
  'ContentIle',
] as const

type ContentType = (typeof CONTENT_TYPES)[number]

// Helper to determine the "Model" to fetch from based on selection
function getModel(type: ContentType): any {
  switch (type) {
    case 'ContentArticle':
      return amplifyClient.models.ContentArticle

    case 'ContentTask':
      return amplifyClient.models.ContentTask

    case 'ContentQuiz':
      return amplifyClient.models.ContentQuiz

    case 'ContentLca':
      return amplifyClient.models.ContentLca

    case 'ContentDiagnosticQuiz':
      return amplifyClient.models.ContentDiagnosticQuiz

    case 'ContentIle':
      return amplifyClient.models.ContentIle

    default:
      return null
  }
}

function ContentDashboard() {
  const navigate = useNavigate()
  const [selectedType, setSelectedType] =
    useState<ContentType>('ContentArticle')
  const [isCreating, setIsCreating] = useState(false)
  const [newCode, setNewCode] = useState('')
  const [newCountry, setNewCountry] = useState('gb')
  const [newType, setNewType] = useState<ContentType>('ContentArticle')
  const [creating, setCreating] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [nextToken, setNextToken] = useState<string | null | undefined>(
    undefined,
  )
  const [tokenHistory, setTokenHistory] = useState<
    Array<string | null | undefined>
  >([undefined])

  const {
    data: contentData,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['admin-content', selectedType, currentPage],
    queryFn: async () => {
      const model = getModel(selectedType)
      if (!model) return { items: [], nextToken: null }
      const result = await model.list({
        limit: 10000000,
        nextToken: tokenHistory[currentPage - 1],
      })
      setNextToken(result.nextToken)
      return { items: result.data, nextToken: result.nextToken }
    },
  })

  const contentList = contentData?.items || []
  const hasNextPage = !!contentData?.nextToken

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

  const handleCreateContent = async () => {
    if (!newCode || !newCountry) return
    setCreating(true)
    try {
      const model = getModel(newType)
      if (!model) return

      const defaultData: any = {
        code: newCode,
        country: newCountry,
      }

      if (newType === 'ContentArticle')
        defaultData.mediaBlocks = JSON.stringify([])
      if (newType === 'ContentQuiz') {
        defaultData.questions = JSON.stringify([])
        defaultData.passingScore = 0
      }
      if (newType === 'ContentTask') defaultData.steps = JSON.stringify([])
      if (newType === 'ContentNarrative')
        defaultData.stages = JSON.stringify([])
      if (newType === 'ContentDiagnosticQuiz')
        defaultData.questions = JSON.stringify([])
      if (newType === 'ContentLca') {
        defaultData.domain = ''
        defaultData.categoryOptions = JSON.stringify([])
        defaultData.products = JSON.stringify([])
      }
      if (newType === 'ContentIle') {
        defaultData.iframeUrl = ''
        defaultData.headerTitle = ''
        defaultData.footerButton = ''
        defaultData.previewImagePath = ''
        defaultData.domains = []
      }

      const { errors } = await model.create(defaultData)
      if (errors) {
        toast.error('Failed to create content', {
          description: errors[0].message,
        })
      } else {
        toast.success('Content created successfully')
        setIsCreating(false)
        setNewCode('')
        resetPagination()
        await refetch()
        navigate({
          to: '/admin/content/$type/$code/$country',
          params: { type: newType, code: newCode, country: newCountry },
        })
      }
    } catch (e) {
      console.error(e)
      toast.error('An error occurred')
    } finally {
      setCreating(false)
    }
  }

  const handleDeleteContent = async (item: any) => {
    if (
      !confirm(
        `Are you sure you want to delete this ${selectedType}? Code: ${item.code}`,
      )
    )
      return

    try {
      const model = getModel(selectedType)
      if (!model) return

      await model.delete({ code: item.code, country: item.country })
      toast.success('Content deleted successfully')
      resetPagination()
      await refetch()
    } catch (e) {
      console.error(e)
      toast.error('Failed to delete content')
    }
  }
  const handleIncludeInResources = async (item: any) => {
    try {
      const model = getModel(selectedType)
      if (!model) return

      await model.update({
        code: item.code,
        country: item.country,
        includeInResources: !item.includeInResources,
      })

      toast.success('Content included in resources successfully')
      resetPagination()
      await refetch()
    } catch (e) {
      console.error(e)
      toast.error('Failed to include content in resources')
    }
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold">Content Management</h2>
          <p className="text-gray-500 text-sm">
            Manage educational and interactive content.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="w-64">
            <Select
              value={selectedType}
              onValueChange={(v) => {
                setSelectedType(v as ContentType)
                resetPagination()
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {CONTENT_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => setIsCreating(true)} className="h-10">
            <Plus className="w-4 h-4 mr-2" /> Create Content
          </Button>
        </div>
      </div>

      {isCreating && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-lg">New Content</h3>
              <button
                onClick={() => setIsCreating(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-gray-400">
                  Content Type
                </label>
                <Select
                  value={newType}
                  onValueChange={(v) => setNewType(v as ContentType)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {CONTENT_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-gray-400">
                  Code (Unique identifier)
                </label>
                <Input
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="e.g. food-waste-article"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-gray-400">
                  Country (ISO)
                </label>
                <Input
                  value={newCountry}
                  onChange={(e) => setNewCountry(e.target.value)}
                  placeholder="gb"
                />
              </div>
            </div>
            <div className="p-6 bg-gray-50 flex gap-3">
              <Button
                onClick={handleCreateContent}
                disabled={creating || !newCode || !newCountry}
                className="flex-1"
              >
                {creating ? 'Creating...' : 'Create Content'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setIsCreating(false)}
                className="px-6 w-auto"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg shadow border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-3">Code</th>
                <th className="px-6 py-3">Country</th>
                {(selectedType == 'ContentArticle' ||
                  selectedType == 'ContentIle') && (
                    <th className="px-6 py-3">Include In Resources</th>
                  )}
                <th className="px-6 py-3 text-right">Actions</th>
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
              {!isLoading && contentList?.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-4 text-center text-gray-500"
                  >
                    No content found for this type.
                  </td>
                </tr>
              )}
              {contentList?.map((item: any) => (
                <tr
                  key={`${item.code}-${item.country}`}
                  className="group bg-white border-b hover:bg-gray-50 transition-colors"
                >
                  <td className="px-6 py-4 font-medium text-gray-900">
                    {item.code}
                  </td>
                  <td className="px-6 py-4 font-mono text-xs text-gray-500 uppercase">
                    {item.country}
                  </td>
                  {(selectedType == 'ContentArticle' ||
                    selectedType == 'ContentIle') && (
                      <td className="px-6 py-4 text-gray-500 max-w-xs truncate">
                        <Checkbox
                          checked={item.includeInResources}
                          onCheckedChange={() => handleIncludeInResources(item)}
                        />
                      </td>
                    )}
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end items-center gap-2">
                      <Link
                        to={'/admin/content/$type/$code/$country'}
                        params={{
                          type: selectedType,
                          code: item.code,
                          country: item.country,
                        }}
                        className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                      >
                        Edit
                      </Link>
                      <Button
                        variant="tertriary"
                        onClick={() => handleDeleteContent(item)}
                        className="h-8 w-8 p-0 text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Delete Content"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {contentList && contentList.length > 0 && (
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
