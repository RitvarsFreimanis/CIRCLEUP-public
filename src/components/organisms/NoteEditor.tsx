import { EditorContent, useEditor } from '@tiptap/react'
import { Link, List, ListOrdered, Save, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { JSONContent } from '@tiptap/react'

import { Button } from '@/components/atoms/Button'
import { tiptapNotesExtensions } from '@/utils/tiptapNotesConfig'

interface NoteEditorProps {
  content: JSONContent | null
  onChange: (content: JSONContent) => void
  onSave: () => void
  onDelete?: () => void
  isSaving?: boolean
  isDeleting?: boolean
}

export function NoteEditor({
  content,
  onChange,
  onSave,
  onDelete,
  isSaving = false,
  isDeleting = false,
}: NoteEditorProps) {
  const { t } = useTranslation('forms')
  const [hasChanges, setHasChanges] = useState(false)

  const editor = useEditor({
    extensions: tiptapNotesExtensions,
    content: content || undefined,
    editorProps: {
      attributes: {
        class:
          'prose prose-sm sm:prose lg:prose-lg xl:prose-2xl focus:outline-none min-h-[300px] p-4',
      },
    },
    onUpdate: ({ editor }) => {
      const json = editor.getJSON()
      onChange(json)
      setHasChanges(true)
    },
  })

  useEffect(() => {
    if (editor && content && !hasChanges) {
      editor.commands.setContent(content)
    }
  }, [content, editor, hasChanges])

  if (!editor) {
    return null
  }

  const handleSave = () => {
    onSave()
    setHasChanges(false)
  }

  const handleAddLink = () => {
    const previousUrl = editor.getAttributes('link').href
    const url = window.prompt('Enter link', previousUrl || 'https://')

    if (url === null) return

    if (url.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }

    const href = url.startsWith('http') ? url : `https://${url}`

    editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            variant="outline"

            className={editor.isActive('bulletList') ? 'bg-accent' : ''}
            type="button"
          >
            <List className="size-4" />
          </Button>

          <Button
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            variant="outline"

            className={editor.isActive('orderedList') ? 'bg-accent' : ''}
            type="button"
          >
            <ListOrdered className="size-4" />
          </Button>

          <Button
            onClick={handleAddLink}
            variant="outline"

            className={editor.isActive('link') ? 'bg-accent' : ''}
            type="button"
          >
            <Link className="size-4" />
          </Button>
        </div>

        {onDelete && (
          <div className="flex gap-2">
            <Button
              onClick={onDelete}
              variant="outline"

              disabled={isDeleting || isSaving}
              type="button"
            >
              <Trash2 className="size-4" />
              {t('delete')}
            </Button>

            <Button
              onClick={handleSave}

              disabled={!hasChanges || isSaving || isDeleting}
              type="button"
            >
              <Save className="size-4" />
              {t('save')}
            </Button>
          </div>
        )}
      </div>

      <div className="border rounded-md">
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}