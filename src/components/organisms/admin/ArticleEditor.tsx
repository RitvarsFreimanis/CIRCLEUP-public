import { EditorContent, useEditor } from '@tiptap/react'
import { getUrl, uploadData } from 'aws-amplify/storage'
import FileHandler from '@tiptap/extension-file-handler'
import {
  Bold as BoldIcon,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic as ItalicIcon,
  Link2,
  List,
  ListOrdered,
  UnderlineIcon,
  Video as VideoIcon,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { JSONContent } from '@tiptap/react'
import { tiptapExtensions } from '@/utils/tiptapConfig'
import { useFreshTiptapContent } from '@/hooks/useFreshTiptapContent'

import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'

interface ArticleEditorProps {
  content: JSONContent | null
  onChange: (content: JSONContent) => void
  contentStorageKey: string
}

export function ArticleEditor({
  content,
  onChange,
  contentStorageKey,
}: ArticleEditorProps) {
  const freshContent = useFreshTiptapContent(content) as JSONContent | null
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const videoInputRef = useRef<HTMLInputElement>(null)

  const editor = useEditor({
    extensions: [
      ...tiptapExtensions,
      FileHandler.configure({
        allowedMimeTypes: [
          'image/png',
          'image/jpeg',
          'image/gif',
          'image/webp',
          'video/mp4',
        ],
        onDrop: (currentEditor, files, pos) => {
          files.forEach(async (file) => {
            try {
              const uuid = crypto.randomUUID()
              const storagePath = `content/${contentStorageKey}/${uuid}`

              await uploadData({
                path: storagePath,
                data: file,
                options: { contentType: file.type },
              }).result

              const urlResult = await getUrl({ path: storagePath })

              const nodeType = file.type.startsWith('video/')
                ? 'video'
                : 'image'

              currentEditor
                .chain()
                .insertContentAt(pos, {
                  type: nodeType,
                  attrs: {
                    src: urlResult.url.toString(),
                    title: storagePath,
                    ...(nodeType === 'video' && { controls: true }),
                  },
                })
                .focus()
                .run()
            } catch (error) {
              console.error('Failed to upload image:', error)
            }
          })
        },
        onPaste: (currentEditor, files, htmlContent) => {
          files.forEach(async (file) => {
            if (htmlContent) {
              console.log(htmlContent)
              return false
            }

            try {
              const uuid = crypto.randomUUID()
              const storagePath = `content/${contentStorageKey}/${uuid}`

              await uploadData({
                path: storagePath,
                data: file,
                options: { contentType: file.type },
              }).result

              const urlResult = await getUrl({ path: storagePath })

              const nodeType = file.type.startsWith('video/')
                ? 'video'
                : 'image'

              currentEditor
                .chain()
                .insertContentAt(currentEditor.state.selection.anchor, {
                  type: nodeType,
                  attrs: {
                    src: urlResult.url.toString(),
                    title: storagePath,
                    ...(nodeType === 'video' && { controls: true }),
                  },
                })
                .focus()
                .run()
            } catch (error) {
              console.error('Failed to upload image:', error)
            }
          })
        },
      }),
    ],
    content: freshContent || undefined,
    // eslint-disable-next-line no-shadow
    onUpdate: ({ editor }) => {
      onChange(editor.getJSON())
    },
  })

  useEffect(() => {
    if (editor && freshContent !== null) {
      const currentContent = editor.getJSON()
      if (JSON.stringify(currentContent) !== JSON.stringify(freshContent)) {
        editor.commands.setContent(freshContent)
      }
    }
  }, [editor, freshContent])
  const setLink = useCallback(() => {
    const previousUrl = editor.getAttributes('link').href
    setLinkUrl(previousUrl || '')
    setIsLinkDialogOpen(true)
  }, [editor])

  const handleSetLink = useCallback(() => {
    if (linkUrl === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange('link')
        .setLink({ href: linkUrl })
        .run()
    }

    setIsLinkDialogOpen(false)
    setLinkUrl('')
  }, [editor, linkUrl])

  const handleImageButtonClick = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleImageUpload = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files
      if (!files || files.length === 0) return

      const file = files[0]

      try {
        const uuid = crypto.randomUUID()
        const storagePath = `content/${contentStorageKey}/${uuid}`

        await uploadData({
          path: storagePath,
          data: file,
          options: { contentType: file.type },
        }).result

        const urlResult = await getUrl({ path: storagePath })

        editor
          .chain()
          .focus()
          .insertContent({
            type: 'image',
            attrs: {
              src: urlResult.url.toString(),
              title: storagePath,
            },
          })
          .run()

        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
      } catch (error) {
        console.error('Failed to upload image:', error)
      }
    },
    [editor, contentStorageKey],
  )

  const handleVideoButtonClick = useCallback(() => {
    videoInputRef.current?.click()
  }, [])

  const handleVideoUpload = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files
      if (!files || files.length === 0) return

      const file = files[0]

      try {
        const uuid = crypto.randomUUID()
        const storagePath = `content/${contentStorageKey}/${uuid}`

        await uploadData({
          path: storagePath,
          data: file,
          options: { contentType: file.type },
        }).result

        const urlResult = await getUrl({ path: storagePath })

        editor
          .chain()
          .focus()
          .insertContent({
            type: 'video',
            attrs: {
              src: urlResult.url.toString(),
              title: storagePath,
              controls: true,
            },
          })
          .run()

        if (videoInputRef.current) {
          videoInputRef.current.value = ''
        }
      } catch (error) {
        console.error('Failed to upload video:', error)
      }
    },
    [editor, contentStorageKey],
  )

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 p-3 border rounded-lg bg-gray-50">
        <div className="flex gap-1 items-center border-r pr-2">
          <Button
            type="button"
            variant="tertriary"
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={`h-8 w-8 p-0 ${editor.isActive('bold') ? 'bg-gray-300' : ''}`}
          >
            <BoldIcon className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant="tertriary"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={`h-8 w-8 p-0 ${editor.isActive('italic') ? 'bg-gray-300' : ''}`}
          >
            <ItalicIcon className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant="tertriary"
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            className={`h-8 w-8 p-0 ${editor.isActive('underline') ? 'bg-gray-300' : ''}`}
          >
            <UnderlineIcon className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex gap-1 items-center border-r pr-2">
          <Button
            type="button"
            variant="tertriary"
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 1 }).run()
            }
            className={`h-8 w-8 p-0 ${editor.isActive('heading', { level: 1 }) ? 'bg-gray-300' : ''}`}
          >
            <Heading1 className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant="tertriary"
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            }
            className={`h-8 w-8 p-0 ${editor.isActive('heading', { level: 2 }) ? 'bg-gray-300' : ''}`}
          >
            <Heading2 className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant="tertriary"
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 3 }).run()
            }
            className={`h-8 w-8 p-0 ${editor.isActive('heading', { level: 3 }) ? 'bg-gray-300' : ''}`}
          >
            <Heading3 className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex gap-1 items-center border-r pr-2">
          <Button
            type="button"
            variant="tertriary"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={`h-8 w-8 p-0 ${editor.isActive('bulletList') ? 'bg-gray-300' : ''}`}
          >
            <List className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant="tertriary"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={`h-8 w-8 p-0 ${editor.isActive('orderedList') ? 'bg-gray-300' : ''}`}
          >
            <ListOrdered className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex gap-1 items-center">
          <Button
            type="button"
            variant="tertriary"
            onClick={setLink}
            className={`h-8 w-8 p-0 ${editor.isActive('link') ? 'bg-gray-300' : ''}`}
          >
            <Link2 className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant="tertriary"
            onClick={handleImageButtonClick}
            className="h-8 w-8 p-0"
          >
            <ImageIcon className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant="tertriary"
            onClick={handleVideoButtonClick}
            className="h-8 w-8 p-0"
          >
            <VideoIcon className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        onChange={handleImageUpload}
        className="hidden"
      />

      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4"
        onChange={handleVideoUpload}
        className="hidden"
      />

      <div className="border rounded-lg p-4 bg-white min-h-[400px]">
        <EditorContent editor={editor} />
      </div>

      {isLinkDialogOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md space-y-4">
            <h3 className="text-lg font-bold">Insert/Edit Link</h3>
            <Input
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://example.com"
              autoFocus
            />
            <div className="flex gap-2 justify-end">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setIsLinkDialogOpen(false)
                  setLinkUrl('')
                }}
              >
                Cancel
              </Button>
              <Button type="button" onClick={handleSetLink}>
                {linkUrl === '' ? 'Remove Link' : 'Set Link'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Old block-based editor (kept for reference during migration)
export function OldArticleEditor({
  blocks,
  onChange,
}: {
  blocks: Array<any>
  onChange: (blocks: Array<any>) => void
}) {
  // This is the old implementation - keeping for backward compatibility
  // Will be removed after migration is complete
  return (
    <div className="p-4 border rounded-lg bg-yellow-50">
      <p className="text-sm text-gray-600 mb-2">
        ⚠️ Old Article Editor - Please migrate to new Tiptap format
      </p>
      <pre className="text-xs overflow-auto max-h-60">
        {JSON.stringify(blocks, null, 2)}
      </pre>
    </div>
  )
}
