import { Plus, Trash2 } from 'lucide-react'
import { ArticleEditor } from './ArticleEditor'
import type { JSONContent } from '@tiptap/react'

import type { GuidancePanel } from '@/types/content'
import { Button } from '@/components/atoms/Button'

interface GuidancePanelEditorProps {
  label: string
  panel: GuidancePanel | null
  onPanelChange: (panel: GuidancePanel | null) => void
  contentStorageKey: string
}

export function GuidancePanelEditor({
  label,
  panel,
  onPanelChange,
  contentStorageKey,
}: GuidancePanelEditorProps) {
  if (!panel) {
    return (
      <Button
        variant="outline"
        onClick={() => onPanelChange({ content: null })}
        className="w-full text-xs border-dashed"
      >
        <Plus className="mr-1 h-3 w-3" /> Add {label}
      </Button>
    )
  }

  const handleContentChange = (content: JSONContent) => {
    onPanelChange({ ...panel, content })
  }

  return (
    <div className="space-y-2 rounded-lg border bg-white p-3 shadow-sm">
      <div className="flex items-center justify-between bg-gray-50 p-2 rounded text-xs font-semibold uppercase text-gray-500">
        <span>{label}</span>
        <Button
          variant="tertriary"
          onClick={() => onPanelChange(null)}
          className="h-6 p-0 text-gray-400 hover:text-red-500 w-fit"
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>

      <ArticleEditor
        content={panel.content}
        onChange={handleContentChange}
        contentStorageKey={contentStorageKey}
      />
    </div>
  )
}
