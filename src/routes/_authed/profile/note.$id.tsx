import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import type { JSONContent } from '@tiptap/react'
import { generateHTML } from '@tiptap/html'

import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { ClearBg } from '@/components/organisms/ClearBg'
import { Header } from '@/components/organisms/Header'
import { NoteEditor } from '@/components/organisms/NoteEditor'
import { useNotes } from '@/hooks/useNotes'
import { tiptapNotesExtensions } from '@/utils/tiptapNotesConfig'

export const Route = createFileRoute('/_authed/profile/note/$id')({
  component: RouteComponent,
})

function RouteComponent() {
  const { id } = Route.useParams()
  const navigate = useNavigate()

  const {
    data: notes,
    isLoading,
    updateNote,
    deleteNote,
    isUpdating,
    isDeleting,
  } = useNotes({
    noteId: id,
  })

  const note = notes?.[0]

  const [title, setTitle] = useState('')
  const [content, setContent] = useState<JSONContent | null>(null)
  const [hasChanges, setHasChanges] = useState(false)
  const [isEditing, setIsEditing] = useState(false)

  useEffect(() => {
    if (note) {
      setTitle(note.title || '')

      try {
        const parsedContent = note.content ? JSON.parse(note.content) : null
        setContent(parsedContent)
      } catch (error) {
        console.error('Failed to parse note content:', error)
        setContent(null)
      }

      setHasChanges(false)
      setIsEditing(false)
    }
  }, [note])

  const noteHtml = useMemo(() => {
    if (!content) return ''

    try {
      return generateHTML(content, tiptapNotesExtensions)
    } catch (error) {
      console.error('Failed to render note content:', error)
      return ''
    }
  }, [content])

  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle)
    setHasChanges(true)
  }

  const handleContentChange = (newContent: JSONContent) => {
    setContent(newContent)
    setHasChanges(true)
  }

  const handleSave = () => {
    if (!note || !content) return

    updateNote({
      id: note.id,
      title,
      content: JSON.stringify(content),
    })

    setHasChanges(false)
    setIsEditing(false)
  }

  const handleCancel = () => {
    if (!note) return

    setTitle(note.title || '')

    try {
      const parsedContent = note.content ? JSON.parse(note.content) : null
      setContent(parsedContent)
    } catch (error) {
      console.error('Failed to parse note content:', error)
      setContent(null)
    }

    setHasChanges(false)
    setIsEditing(false)
  }

  const handleDelete = () => {
    if (!note) return

    if (confirm('Are you sure you want to delete this note?')) {
      deleteNote(note.id)
      navigate({ to: '/resources/utilities' })
    }
  }

  if (isLoading) {
    return (
      <div className="relative flex flex-col pb-8 md:pb-16">
        <ClearBg />
        <Header
          title="Note"
          arrowPositon="left"
          arrowTo="/resources/utilities"
        />
        <div className="flex justify-center items-center p-12">
          <LoadingSpinner />
        </div>
      </div>
    )
  }

  if (!note) {
    return (
      <div className="relative flex flex-col pb-8 md:pb-16">
        <ClearBg />
        <Header
          title="Note"
          arrowPositon="left"
          arrowTo="/resources/utilities"
        />
        <div className="flex justify-center items-center p-12">
          <Text>Note not found</Text>
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex flex-col pb-8 md:pb-16">
      <ClearBg />

      <Header title="Note" arrowPositon="left" arrowTo="/resources/utilities" />

      <div className="flex flex-col gap-6 p-4 md:p-12 max-w-4xl mx-auto w-full">
        {!isEditing ? (
          <>
            <div className="flex justify-between items-start gap-4">
              <Text className="text-2xl font-semibold text-black">
                {title}
              </Text>


            </div>

            <div
              className="tiptap-content w-full"
              dangerouslySetInnerHTML={{ __html: noteHtml }}
            />
            <Button type="button" onClick={() => setIsEditing(true)}>
              Edit
            </Button>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-4">
              <Text variant="ui-label" className="text-black!">
                Title
              </Text>

              <Input
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Note title"
                className="text-lg font-semibold"
                disabled={isUpdating || isDeleting}
              />
            </div>

            <NoteEditor
              content={content}
              onChange={handleContentChange}
              onSave={handleSave}
              onDelete={handleDelete}
              isSaving={isUpdating}
              isDeleting={isDeleting}
            />

            <div className="flex gap-3">
              <Button
                type="button"
                onClick={handleSave}
                disabled={!hasChanges || isUpdating || isDeleting}
              >
                {isUpdating ? 'Saving...' : 'Save changes'}
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={handleCancel}
                disabled={isUpdating || isDeleting}
              >
                Cancel
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}