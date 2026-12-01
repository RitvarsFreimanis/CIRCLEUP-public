import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { ChevronLeft, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { getUrl, list, remove, uploadData } from 'aws-amplify/storage'

import type { JSONContent } from '@tiptap/react'

import { Button } from '@/components/atoms/Button'
import { Checkbox } from '@/components/atoms/Checkbox'
import { Input } from '@/components/atoms/Input'
import { Textarea } from '@/components/atoms/Textarea'
import { ArticleEditor } from '@/components/organisms/admin/ArticleEditor'
import { QuestionsEditor } from '@/components/organisms/admin/QuestionsEditor'
import { amplifyClient } from '@/utils/amplifyClient'
import { DiagnosticQuestionsEditor } from '@/components/organisms/admin/DiagnosticQuestionsEditor'
import { InfoStepsEditor } from '@/components/organisms/admin/InfoStepsEditor'
import { TaskStepsEditor } from '@/components/organisms/admin/TaskStepsEditor'
import { LcaOptionsEditor } from '@/components/organisms/admin/LcaOptionsEditor'
import { LcaProductsEditor } from '@/components/organisms/admin/LcaProductsEditor'
import { getIleDomains, ILE_DOMAINS } from '@/utils/ileResources'

const emptyDoc: JSONContent = {
  type: 'doc',
  content: [],
}

function normalizeTiptapContent(value: unknown): JSONContent {
  if (!value) return emptyDoc

  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      if (parsed && typeof parsed === 'object') return parsed as JSONContent
    } catch {
      return {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: value }],
          },
        ],
      }
    }
  }

  return value as JSONContent
}

function tryParseJSON(str: string) {
  if (typeof str !== 'string') return str
  try {
    const o = JSON.parse(str)
    if (o && typeof o === 'object') return o
  } catch (e) { }
  return str
}

export const Route = createFileRoute('/admin/content/$type/$code/$country')({
  component: ContentEditor,
})

function getModel(type: string): any {
  if (type === 'ContentArticle') return amplifyClient.models.ContentArticle
  if (type === 'ContentTask') return amplifyClient.models.ContentTask
  if (type === 'ContentQuiz') return amplifyClient.models.ContentQuiz
  if (type === 'ContentLca') return amplifyClient.models.ContentLca
  if (type === 'ContentNarrative') return amplifyClient.models.ContentNarrative
  if (type === 'ContentDiagnosticQuiz')
    return amplifyClient.models.ContentDiagnosticQuiz
  if (type === 'ContentIle') return amplifyClient.models.ContentIle
  return null
}

function ContentEditor() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { type, code, country } = Route.useParams()
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [saving, setSaving] = useState(false)

  const [previewUploadFile, setPreviewUploadFile] = useState<File | null>(null)
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null)
  const [uploadingPreview, setUploadingPreview] = useState(false)

  const {
    data: item,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['admin-content-item', type, code, country],
    queryFn: async () => {
      const model = getModel(type)
      if (!model) return null

      const { data } = await model.get({ code, country })
      return data || null
    },
  })

  const { data: savedPreviewUrl } = useQuery({
    queryKey: ['ile-preview-url', formData.previewImagePath],
    queryFn: async () => {
      if (!formData.previewImagePath) return null
      const result = await getUrl({ path: formData.previewImagePath })
      return result.url.toString()
    },
    enabled: type === 'ContentIle' && !!formData.previewImagePath,
  })

  useEffect(() => {
    if (item) {
      const { createdAt, updatedAt, ...rest } = item

      const parsedData = { ...rest }
      Object.keys(parsedData).forEach((key) => {
        const val = parsedData[key]
        if (
          typeof val === 'string' &&
          (val.startsWith('{') || val.startsWith('['))
        ) {
          parsedData[key] = tryParseJSON(val)
        }
      })

      if (type === 'ContentLca') {
        parsedData.description = normalizeTiptapContent(parsedData.description)
        parsedData.description2 = normalizeTiptapContent(parsedData.description2)
      }
      if (type === 'ContentIle') {
        parsedData.domains = getIleDomains(parsedData)
      }

      setFormData(parsedData)
    }
  }, [item, type])

  useEffect(() => {
    return () => {
      if (previewImageUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(previewImageUrl)
      }
    }
  }, [previewImageUrl])

  const handleCreate = async () => {
    setSaving(true)
    try {
      const model = getModel(type)
      if (!model) return

      const defaultData: any = {
        code,
        country,
      }

      if (type === 'ContentArticle') {
        defaultData.mediaBlocks = JSON.stringify([])
        defaultData.includeInResources = false
      }

      if (type === 'ContentQuiz') {
        defaultData.questions = JSON.stringify([])
        defaultData.passingScore = 0
      }

      if (type === 'ContentTask') { defaultData.steps = JSON.stringify([]); defaultData.lcaDescription = '' }

      if (type === 'ContentNarrative') defaultData.stages = JSON.stringify([])

      if (type === 'ContentDiagnosticQuiz') {
        defaultData.questions = JSON.stringify([])
        defaultData.infoSteps = JSON.stringify([])
      }

      if (type === 'ContentLca') {
        defaultData.domain = ''
        defaultData.description = JSON.stringify(emptyDoc)
        defaultData.description2 = JSON.stringify(emptyDoc)
        defaultData.categoryOptions = JSON.stringify([])
        defaultData.products = JSON.stringify([])
      }

      if (type === 'ContentIle') {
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
        await refetch()
        // await cleanupStaleMedia()
      }
    } catch (e) {
      toast.error('Failed to create')
    } finally {
      setSaving(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)

    try {
      const model = getModel(type)

      if (model && item) {
        const dataToSave = { ...formData }

        Object.keys(dataToSave).forEach((key) => {
          if (type === 'ContentIle' && key === 'domains') return
          const val = dataToSave[key]

          if (typeof val === 'object' && val !== null) {
            dataToSave[key] = JSON.stringify(val)
          }
        })

        const { errors } = await model.update(dataToSave)

        if (errors) {
          toast.error('Something went wrong while saving', {
            description: errors[0].message,
          })
        } else {
          toast.success('Saved successfully')
          if (type === 'ContentIle') {
            void queryClient.invalidateQueries({ queryKey: ['content', 'ile'] })
          }
        }

        await refetch()
        // await cleanupStaleMedia()
      }
    } catch (e) {
      console.error(e)
      toast.error('Failed to save')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this content?')) return

    setSaving(true)

    try {
      const model = getModel(type)

      if (model && item) {
        await model.delete({ code: item.code, country: item.country })
        toast.success('Content deleted')
        navigate({ to: '/admin/content' })
      }
    } catch (e) {
      console.error(e)
      toast.error('Failed to delete')
    } finally {
      setSaving(false)
    }
  }

  const handleChange = (key: string, value: any) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
  }

  const handlePreviewFileSelect = (file: File | null) => {
    if (!file) return

    if (previewImageUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(previewImageUrl)
    }

    setPreviewUploadFile(file)
    setPreviewImageUrl(URL.createObjectURL(file))
  }

  const handleUploadPreviewImage = async () => {
    if (!previewUploadFile) return

    setUploadingPreview(true)

    try {
      const fileExtension = previewUploadFile.name.split('.').pop() || 'png'
      const safeCode = code.replace(/[^a-zA-Z0-9-_]/g, '-')
      const safeCountry = country.replace(/[^a-zA-Z0-9-_]/g, '-')
      const filePath = `content/other/ile-preview-${safeCode}-${safeCountry}.${fileExtension}`

      await uploadData({
        path: filePath,
        data: previewUploadFile,
        options: {
          contentType: previewUploadFile.type,
        },
      }).result

      handleChange('previewImagePath', filePath)
      toast.success('Preview image uploaded')
    } catch (error) {
      console.error(error)
      toast.error('Failed to upload preview image')
    } finally {
      setUploadingPreview(false)
    }
  }

  const contentStorageKey = type + '/' + code + '/' + formData.country

  const cleanupStaleMedia = async () => {
    const findMedia = (node: any): Array<any> => {
      if (!node) return []

      if (Array.isArray(node)) {
        return node.flatMap(findMedia)
      }

      if (typeof node !== 'object') return []

      const self = node.type === 'image' || node.type === 'video' ? [node] : []
      const children = Array.isArray(node.content) ? findMedia(node.content) : []

      return [...self, ...children]
    }

    let referencedMediaNodes: Array<any> = []

    if (type === 'ContentTask') {
      const steps =
        typeof formData.steps === 'string'
          ? JSON.parse(formData.steps)
          : formData.steps || []

      referencedMediaNodes = steps.flatMap((step: any) => {
        if (!step?.description || typeof step.description === 'string') return []
        return findMedia(step.description)
      })
    } else if (type === 'ContentDiagnosticQuiz') {
      const infoSteps =
        typeof formData.infoSteps === 'string'
          ? JSON.parse(formData.infoSteps)
          : formData.infoSteps || []

      referencedMediaNodes = infoSteps.flatMap((step: any) => {
        if (!step?.description || typeof step.description === 'string') return []
        return findMedia(step.description)
      })
    } else if (type === 'ContentLca') {
      referencedMediaNodes = [...findMedia(formData.description), ...findMedia(formData.description2)]
    } else {
      referencedMediaNodes = findMedia(formData.content)
    }

    const referencedMediaPaths = referencedMediaNodes
      .map((media: any) => media.attrs?.title)
      .filter(Boolean) as Array<string>

    const referencedUUIDs = referencedMediaPaths
      .map((path) => {
        const parts = path.split('/')
        return parts[parts.length - 1]
      })
      .filter(Boolean)

    const { items } = await list({
      path: `content/${contentStorageKey}/`,
    })

    const storedKeys = items.map((item: any) => item.path).filter(Boolean)

    const storedUUIDs = storedKeys.map((key) => {
      const parts = key.split('/')
      return parts[parts.length - 1]
    })

    const unusedUUIDs = storedUUIDs.filter(
      (uuid) => !referencedUUIDs.includes(uuid),
    )

    const unusedKeys = unusedUUIDs.map(
      (uuid) => `content/${contentStorageKey}/${uuid}`,
    )

    console.log('[cleanupStaleMedia]', {
      type,
      contentStorageKey,
      referencedMediaPaths,
      referencedUUIDs,
      storedKeys,
      storedUUIDs,
      unusedKeys,
    })

    await Promise.all(unusedKeys.map((key) => remove({ path: key })))
  }

  if (isLoading) return <div className="p-8">Loading...</div>

  if (!item)
    return (
      <div className="p-8 max-w-4xl mx-auto flex flex-col items-center justify-center min-h-[50vh]">
        <div className="bg-red-50 text-red-800 p-6 rounded-xl border border-red-100 text-center space-y-4 max-w-md">
          <h2 className="text-xl font-bold">Content not found</h2>
          <p className="text-sm opacity-90">
            The content for <strong>{type}</strong> with code{' '}
            <strong>{code}</strong> and country <strong>{country}</strong> does
            not exist in the database.
          </p>
          <div className="pt-2 flex flex-col gap-2 items-center">
            <Button onClick={handleCreate} disabled={saving} className="w-fit">
              {saving ? 'Creating...' : 'Create it now'}
            </Button>
            <Link
              to="/admin/content"
              className="text-xs text-red-600 hover:underline"
            >
              Back to content list
            </Link>
          </div>
        </div>
      </div>
    )

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <Link
        to="/admin/content"
        className="flex items-center text-sm text-gray-500 hover:text-gray-900 mb-4"
      >
        <ChevronLeft className="w-4 h-4 mr-1" />
        Back to Content List
      </Link>

      <div className="flex justify-between items-center mb-6 border-b pb-4">
        <h2 className="text-2xl font-bold">Edit {type}</h2>

        <div className="flex gap-2">
          <Button
            variant="tertriary"
            onClick={handleDelete}
            disabled={saving}
            className="text-red-500 hover:bg-red-50"
          >
            <Trash2 className="w-4 h-4 mr-2" /> Delete Content
          </Button>

          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>

      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-700">Code</label>
            <Input value={formData.code || ''} disabled className="bg-gray-50" />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700">Country</label>
            <Input
              value={formData.country || ''}
              disabled
              className="bg-gray-50"
            />
          </div>
        </div>

        {type === 'ContentTask' && <div className="space-y-2 rounded-xl border bg-gray-50 p-4">
          <label htmlFor="task-lca-description" className="text-sm font-medium">Task-specific LCA instructions (optional)</label>
          <Textarea id="task-lca-description" rows={6} value={formData.lcaDescription || ''} onChange={event => handleChange('lcaDescription', event.target.value)} />
          <p className="text-sm text-gray-600">Explain how to record savings for this task. These instructions appear while answering its LCA request; they are not an extra completion step. Enter text in this content record's language.</p>
        </div>}
        {type === 'ContentIle' && (
          <fieldset disabled={saving} className="space-y-3 rounded-xl border bg-gray-50 p-4">
            <legend className="px-2 text-sm font-medium text-gray-700">
              Applicable domains (optional)
            </legend>
            <div className="flex flex-wrap gap-x-5 gap-y-3">
              {ILE_DOMAINS.map((domain) => (
                <label key={domain} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={formData.domains?.includes(domain) ?? false}
                    onCheckedChange={(checked) => {
                      const selected = getIleDomains(formData)
                      handleChange('domains', checked === true
                        ? [...selected, domain]
                        : selected.filter((item) => item !== domain))
                    }}
                  />
                  {domain}
                </label>
              ))}
            </div>
            <p className="text-sm text-gray-600">
              Leave every box unchecked to list this ILE under General.
            </p>
            {item?.domains == null && (
              <p className="text-sm text-gray-600">
                Initial selections are suggested from the existing code or title.
              </p>
            )}
          </fieldset>
        )}
        {Object.keys(formData).map((key) => {
          const value = formData[key]

          if (
            [
              'code',
              'country',
              'id',
              'createdAt',
              'updatedAt',
              '__typename',
              'userTaskProgress',
              'guidance',
              'guidancePosition',
              ...(type === 'ContentTask' ? ['lcaDescription'] : []),
              ...(type === 'ContentIle' ? ['domains'] : []),
              'mediaBlocks',
            ].includes(key)
          ) {
            return null
          }

          const isJson = typeof value === 'object' && value !== null

          return (
            <div key={key} className="space-y-2">
              <label className="text-sm font-medium text-gray-700 capitalize">
                {key}
              </label>

              {key === 'categoryOptions' && type === 'ContentLca' ? (
                <LcaOptionsEditor
                  categoryOptions={value as Array<any>}
                  onChange={(newOptions) => handleChange(key, newOptions)}
                  products={formData.products || []}
                  onProductsChange={(newProducts) =>
                    handleChange('products', newProducts)
                  }
                />
              ) : key === 'products' && type === 'ContentLca' ? (
                <LcaProductsEditor
                  products={value as Array<any>}
                  onChange={(newProducts) => handleChange(key, newProducts)}
                  availableCategories={(formData.categoryOptions || []).map(
                    (c: any) => c.category,
                  )}
                />
              ) : ['description', 'description2'].includes(key) && type === 'ContentLca' ? (
                <ArticleEditor
                  content={normalizeTiptapContent(value)}
                  onChange={(newContent) => handleChange(key, newContent)}
                  contentStorageKey={`${contentStorageKey}/${key}`}
                />
              ) : key === 'infoSteps' && type === 'ContentDiagnosticQuiz' ? (
                <InfoStepsEditor
                  steps={value || []}
                  onChange={(newSteps) => handleChange(key, newSteps)}
                />
              ) : key === 'questions' ? (
                type === 'ContentDiagnosticQuiz' ? (
                  <DiagnosticQuestionsEditor
                    questions={value as Array<any>}
                    onChange={(newQuestions) => handleChange(key, newQuestions)}
                  />
                ) : (
                  <QuestionsEditor
                    questions={value as Array<any>}
                    onChange={(newQuestions) => handleChange(key, newQuestions)}
                  />
                )
              ) : key === 'content' ? (
                <ArticleEditor
                  content={value as JSONContent}
                  onChange={(newContent) => handleChange(key, newContent)}
                  contentStorageKey={contentStorageKey}
                />
              ) : key === 'steps' ? (
                <TaskStepsEditor
                  steps={value as Array<any>}
                  onChange={(newSteps) => handleChange(key, newSteps)}
                  contentStorageKey={contentStorageKey}
                />
              ) : key === 'previewImagePath' && type === 'ContentIle' ? (
                <div className="space-y-4 rounded-xl border p-4 bg-gray-50">
                  <div className="text-sm text-gray-600">
                    Upload image for ILE card preview
                  </div>

                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handlePreviewFileSelect(e.target.files?.[0] || null)
                    }
                  />

                  {previewImageUrl || savedPreviewUrl ? (
                    <img
                      src={previewImageUrl || savedPreviewUrl || ''}
                      alt="ILE preview"
                      className="w-full max-w-xs h-40 object-cover rounded-lg border"
                    />
                  ) : (
                    <div className="w-full max-w-xs h-40 rounded-lg border bg-white flex items-center justify-center text-sm text-gray-400">
                      No image uploaded
                    </div>
                  )}

                  <div className="flex gap-3">
                    <Button
                      type="button"
                      onClick={handleUploadPreviewImage}
                      disabled={!previewUploadFile || uploadingPreview}
                    >
                      {uploadingPreview ? 'Uploading...' : 'Upload image'}
                    </Button>

                    {value && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          handleChange('previewImagePath', '')
                          setPreviewUploadFile(null)

                          if (previewImageUrl?.startsWith('blob:')) {
                            URL.revokeObjectURL(previewImageUrl)
                          }

                          setPreviewImageUrl(null)
                        }}
                      >
                        Remove image
                      </Button>
                    )}
                  </div>

                  {value && (
                    <div className="text-xs text-gray-500 break-all">
                      Stored path: {value}
                    </div>
                  )}
                </div>
              ) : key === 'includeInResources' ? (
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={value}
                    onCheckedChange={(checked) => handleChange(key, checked)}
                  />
                  <span className="text-sm text-gray-600">
                    Include in resources
                  </span>
                </div>
              ) : typeof value === 'boolean' || key === 'tutorial' ? (
                <div className="flex items-center">
                  <Checkbox
                    checked={value}
                    onCheckedChange={(checked) => handleChange(key, checked)}
                  />
                </div>
              ) : isJson ? (
                <Textarea
                  className="font-mono text-xs h-32"
                  value={JSON.stringify(value, null, 2)}
                  onChange={(e) => {
                    try {
                      handleChange(key, JSON.parse(e.target.value))
                    } catch (_e) { }
                  }}
                />
              ) : (
                <Input
                  value={value || ''}
                  onChange={(e) => handleChange(key, e.target.value)}
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
