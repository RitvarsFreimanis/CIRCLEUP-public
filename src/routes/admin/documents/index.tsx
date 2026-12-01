import { Link, createFileRoute } from '@tanstack/react-router'
import { Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import type { DocumentType } from '@/hooks/useDocument'
import { Button } from '@/components/atoms/Button'
import { Dialog, DialogContent, DialogFooter } from '@/components/atoms/Dialog'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/Select.tsx'
import {
  useAllDocuments,
  useCreateDocument,
  useDeleteDocument,
} from '@/hooks/useDocument'

export const Route = createFileRoute('/admin/documents/')({
  component: DocumentsAdmin,
})

const DOCUMENT_TYPES: Array<{ value: DocumentType; label: string }> = [
  { value: 'smartbin-instructions', label: 'SmartBin Instructions' },
  { value: 'privacy-policy', label: 'Privacy Policy' },
]

function DocumentsAdmin() {
  const { data: allDocuments, isLoading } = useAllDocuments()
  const deleteDocument = useDeleteDocument()
  const createDocument = useCreateDocument()
  const [isCreating, setIsCreating] = useState(false)
  const [newCountry, setNewCountry] = useState('')
  const [newType, setNewType] = useState<DocumentType>('smartbin-instructions')
  const [creating, setCreating] = useState(false)

  const handleDelete = (type: DocumentType, country: string) => {
    const typeLabel =
      DOCUMENT_TYPES.find((t) => t.value === type)?.label || type
    if (
      !confirm(
        `Are you sure you want to delete ${typeLabel} for ${country.toUpperCase()}?`,
      )
    )
      return

    deleteDocument.mutate(
      { country, type },
      {
        onSuccess: () => toast.success('Deleted successfully'),
        onError: () => toast.error('Failed to delete'),
      },
    )
  }

  const handleCreate = () => {
    if (!newCountry || !newType) return
    setCreating(true)

    createDocument.mutate(
      {
        country: newCountry.toLowerCase(),
        content: undefined,
        type: newType,
      },
      {
        onSuccess: () => {
          toast.success('Document created successfully')
          setIsCreating(false)
          setNewCountry('')
          setNewType('smartbin-instructions')
          setCreating(false)
          window.location.href = `/admin/documents/${newType}/${newCountry.toLowerCase()}`
        },
        onError: () => {
          toast.error('Failed to create document')
          setCreating(false)
        },
      },
    )
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold">Documents</h2>
          <p className="text-gray-500 text-sm">
            Manage documents per country and type.
          </p>
        </div>
        <Button onClick={() => setIsCreating(true)} className="h-10 w-fit">
          <Plus className="w-4 h-4 mr-2" /> Create New
        </Button>
      </div>

      <Dialog open={isCreating} onOpenChange={setIsCreating}>
        <DialogContent>
          <Text variant="h3" className="text-black!">
            New Document
          </Text>
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-gray-400">
              Document Type
            </label>
            <Select
              value={newType}
              onValueChange={(value) => setNewType(value as DocumentType)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select document type" />
              </SelectTrigger>
              <SelectContent>
                {DOCUMENT_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-gray-400">
              Country Code (ISO)
            </label>
            <Input
              value={newCountry}
              onChange={(e) => setNewCountry(e.target.value.toLowerCase())}
              placeholder="gb"
            />
          </div>
          <DialogFooter>
            <Button
              onClick={handleCreate}
              disabled={creating || !newCountry}
              className="flex-1"
            >
              {creating ? 'Creating...' : 'Create Document'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setIsCreating(false)}
              className="px-6 w-auto"
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <div className="bg-white rounded-lg shadow border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Country</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={3} className="px-6 py-4 text-center">
                    Loading...
                  </td>
                </tr>
              )}
              {!isLoading && (!allDocuments || allDocuments.length === 0) && (
                <tr>
                  <td
                    colSpan={3}
                    className="px-6 py-4 text-center text-gray-500"
                  >
                    No documents created yet.
                  </td>
                </tr>
              )}
              {(allDocuments as any[] | undefined)?.map((doc: any) => {
                const typeLabel =
                  DOCUMENT_TYPES.find((t) => t.value === doc.type)?.label ||
                  doc.type
                return (
                  <tr
                    key={`${doc.type}-${doc.country}`}
                    className="group bg-white border-b hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <span className="text-xs font-semibold bg-blue-50 text-blue-600 px-2 py-1 rounded">
                        {typeLabel}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-gray-500 uppercase">
                      {doc.country}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end items-center gap-2">
                        <Link
                          to="/admin/documents/$type/$country"
                          params={{ type: doc.type, country: doc.country }}
                          className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          Edit
                        </Link>
                        <Button
                          variant="tertriary"
                          onClick={() => handleDelete(doc.type, doc.country)}
                          className="h-8 w-8 p-0 text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                          title="Delete Document"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
