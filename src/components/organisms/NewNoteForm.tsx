import { useForm } from '@tanstack/react-form'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import type { JSONContent } from '@tiptap/react'

import { Button } from '@/components/atoms/Button'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'
import { NoteEditor } from '@/components/organisms/NoteEditor'
import { useNotes } from '@/hooks/useNotes'
import { FieldInfo } from '@/utils/utils'

interface NewNoteFormProps {
  dialogOpen: boolean
  setDialogOpen: (newState: boolean) => void
}

export function NewNoteForm({ dialogOpen, setDialogOpen }: NewNoteFormProps) {
  const { t } = useTranslation('forms')
  const { createNoteAsync, isCreating } = useNotes()
  const [noteContent, setNoteContent] = useState<JSONContent | null>(null)

  const noteSchema = z.object({
    title: z.string().min(1, t('titleRequired')),
    content: z.any().refine((val) => val !== null, t('contentRequired')),
  })

  const form = useForm({
    defaultValues: {
      title: '',
      content: null as JSONContent | null,
    } as z.infer<typeof noteSchema>,
    validators: {
      onChange: noteSchema,
      onSubmit: noteSchema,
    },
    onSubmit: async ({ value }) => {
      if (!value.content) return

      await createNoteAsync({
        title: value.title,
        content: JSON.stringify(value.content),
      })

      form.reset()
      setNoteContent(null)
      setDialogOpen(false)
    },
  })

  const isLoading = form.state.isSubmitting || isCreating

  return (
    <Dialog
      open={dialogOpen}
      onOpenChange={(open) => {
        setDialogOpen(open)

        if (!open) {
          form.reset()
          setNoteContent(null)
        }
      }}
    >
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogTitle className="flex justify-center">
          {t('createNote')}
        </DialogTitle>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            form.handleSubmit()
          }}
        >
          <form.Field
            name="title"
            children={(field) => (
              <div className="mb-7 flex flex-col gap-4">
                <Text variant="ui-label" className="text-black!">
                  {t('noteTitle')}
                </Text>

                <Input
                  id={field.name}
                  placeholder={t('enterNoteTitle')}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className={
                    field.state.meta.errors.length > 0
                      ? 'border-destructive'
                      : ''
                  }
                  disabled={isLoading}
                />

                <FieldInfo field={field} />
              </div>
            )}
          />

          <form.Field
            name="content"
            children={(field) => (
              <div className="flex flex-col gap-4">
                <Text variant="ui-label" className="text-black!">
                  {t('noteContent')}
                </Text>

                <NoteEditor
                  content={noteContent}
                  onChange={(content) => {
                    setNoteContent(content)
                    field.handleChange(content)
                  }}
                  onSave={() => {
                    form.handleSubmit()
                  }}
                  isSaving={isLoading}
                />

                <FieldInfo field={field} />
              </div>
            )}
          />

          <div className="bg-border h-px px-4 w-full my-8" />

          <form.Subscribe
            selector={(state) => [state.canSubmit, state.isSubmitting]}
            children={([canSubmit]) => (
              <Button
                className="mt-6 flex justify-center items-center gap-2"
                type="submit"
                disabled={!canSubmit || isLoading}
              >
                {isLoading ? t('creatingNote') : t('createNote')}
              </Button>
            )}
          />
        </form>
      </DialogContent>
    </Dialog>
  )
}