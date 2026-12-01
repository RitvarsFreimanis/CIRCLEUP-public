import { Link, createFileRoute } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useEffect, useState } from 'react'
import { ChevronLeft, Trash2 } from 'lucide-react'
import type { DocumentType } from '@/hooks/useDocument'
import {
  useCreateDocument,
  useDeleteDocument,
  useDocument,
  useUpdateDocument,
} from '@/hooks/useDocument'
import { ArticleEditor } from '@/components/organisms/admin/ArticleEditor'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'

export const Route = createFileRoute('/admin/documents/$type/$country')({
  component: DocumentEditor,
})

const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  'smartbin-instructions': 'SmartBin Instructions',
  'privacy-policy': 'Privacy Policy',
  'terms-and-conditions': 'Terms and Conditions',
  faq: 'FAQ',
  about: 'About',
}

function DocumentEditor() {
  const { type, country } = Route.useParams()
  const navigate = Route.useNavigate()
  const { data: document, isLoading } = useDocument(
    type as DocumentType,
    country,
  )
  const createMutation = useCreateDocument()
  const updateMutation = useUpdateDocument()
  const deleteMutation = useDeleteDocument()

  const [content, setContent] = useState<any>(null)
  const [saving, setSaving] = useState(false)

  const typeLabel = DOCUMENT_TYPE_LABELS[type as DocumentType] || type

  useEffect(() => {
    if (document) {
      setContent(document.content ?? {
        type: 'doc',
        content: [],
      })
    }
  }, [document])

  const handleCreate = async () => {
    setSaving(true)
    const data = {
      country,
      content: undefined,
      type: type as DocumentType,
    }

    createMutation.mutate(data, {
      onSuccess: () => {
        toast.success('Document created successfully')
        setSaving(false)
      },
      onError: () => {
        toast.error('Failed to create')
        setSaving(false)
      },
    })
  }

  const handleSave = async () => {
    setSaving(true)
    const data = {
      country,
      content: content ?? {
        type: 'doc',
        content: [],
      },
      type: type as DocumentType,
    }

    if (document) {
      updateMutation.mutate(data, {
        onSuccess: () => {
          toast.success('Saved successfully')
          setSaving(false)
        },
        onError: () => {
          toast.error('Failed to save')
          setSaving(false)
        },
      })
    } else {
      handleCreate()
    }
  }

  const handleDelete = async () => {
    if (
      !confirm(
        `Are you sure you want to delete ${typeLabel} for ${country.toUpperCase()}?`,
      )
    )
      return

    setSaving(true)
    deleteMutation.mutate(
      { country, type: type as DocumentType },
      {
        onSuccess: () => {
          toast.success('Document deleted successfully')
          navigate({ to: '/admin/documents' })
        },
        onError: () => {
          toast.error('Failed to delete')
          setSaving(false)
        },
      },
    )
  }

  if (isLoading) return <div className="p-8">Loading...</div>

  if (!document) {
    return (
      <div className="p-8 max-w-4xl mx-auto flex flex-col items-center justify-center min-h-[50vh]">
        <div className="bg-red-50 text-red-800 p-6 rounded-xl border border-red-100 text-center space-y-4 max-w-md">
          <h2 className="text-xl font-bold">Document not found</h2>
          <p className="text-sm opacity-90">
            {typeLabel} for country <strong>{country.toUpperCase()}</strong>{' '}
            does not exist in the database.
          </p>
          <div className="pt-2 flex flex-col gap-2 items-center">
            <Button onClick={handleCreate} disabled={saving} className="w-fit">
              {saving ? 'Creating...' : 'Create it now'}
            </Button>
            <Link
              to="/admin/documents"
              className="text-xs text-red-600 hover:underline"
            >
              Back to documents list
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <Link
        to="/admin/documents"
        className="flex items-center text-sm text-gray-500 hover:text-gray-900 mb-4"
      >
        <ChevronLeft className="w-4 h-4 mr-1" />
        Back to Documents List
      </Link>

      <div className="flex justify-between items-center mb-6 border-b pb-4">
        <h2 className="text-2xl font-bold">
          Edit {typeLabel} ({country.toUpperCase()})
        </h2>
        <div className="flex gap-2">
          <Button
            variant="tertriary"
            onClick={handleDelete}
            disabled={saving}
            className="text-red-500 hover:bg-red-50"
          >
            <Trash2 className="w-4 h-4 mr-2" /> Delete Document
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>

      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-700">Type</label>
            <Input value={typeLabel} disabled className="bg-gray-50" />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700">Country</label>
            <Input
              value={country.toUpperCase()}
              disabled
              className="bg-gray-50"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700">Content</label>
          <ArticleEditor
            content={content}
            onChange={setContent}
            contentStorageKey={`Document/${type}/${country}`}
          />
        </div>
      </div>
    </div>
  )
}
