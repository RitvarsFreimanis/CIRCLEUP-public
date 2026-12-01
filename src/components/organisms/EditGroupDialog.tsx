import { useForm } from '@tanstack/react-form'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import type { Schema } from 'amplify/data/resource'
import { Button } from '@/components/atoms/Button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/Dialog'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'
import { Textarea } from '@/components/atoms/Textarea'
import { FieldInfo, cn } from '@/utils/utils'
import { useUpdateGroup } from '@/hooks/useGroups'
import { useImages } from '@/hooks/useImages'
import PlusIcon from '@/assets/icons/plus.svg?react'

interface EditGroupDialogProps {
  group: Schema['Group']['type']
  dialogOpen: boolean
  setDialogOpen: (open: boolean) => void
}

export const EditGroupDialog = ({
  group,
  dialogOpen,
  setDialogOpen,
}: EditGroupDialogProps) => {
  const { t } = useTranslation(['forms', 'profile', 'validation', 'common'])
  const { mutateAsync: updateGroupAsync } = useUpdateGroup()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [iconFile, setIconFile] = useState<File | null>(null)
  const [iconPreview, setIconPreview] = useState<string | null>(null)

  const { data: existingIconImages } = useImages({
    params: {
      resourceType: 'group',
      resourceId: group.id,
      fileName: group.iconFileName ?? '',
    },
    enabled: !!group.iconFileName,
  })

  const existingIconUrl = existingIconImages?.[0]?.signedUrl ?? null

  useEffect(() => {
    if (existingIconUrl && !iconFile) {
      setIconPreview(existingIconUrl)
    }
  }, [existingIconUrl, iconFile])

  const groupSchema = z.object({
    name: z.string().min(3, t('validation:groupNameTooShort')),
    description: z.string(),
  })

  const form = useForm({
    defaultValues: {
      name: group.name ?? '',
      description: group.description ?? '',
    },
    validators: { onSubmit: groupSchema },
    onSubmit: async ({ value }) => {
      try {
        await updateGroupAsync({
          id: group.id,
          name: value.name,
          description: value.description || undefined,
          iconFile: iconFile || undefined,
        })
        handleClose()
        toast.success(t('profile:groupUpdated'))
      } catch (error) {
        toast.error(t('profile:groupUpdateFailed'), {
          description: String(error),
        })
        console.error(error)
      }
    },
  })

  const handleClose = () => {
    setDialogOpen(false)
    form.reset()
    setIconFile(null)
    setIconPreview(existingIconUrl)
  }

  const handleIconChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setIconFile(file)
      setIconPreview(URL.createObjectURL(file))
    }
  }

  const isLoading = form.state.isSubmitting

  return (
    <>
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('profile:editGroup')}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              form.handleSubmit()
            }}
          >
            <div className="flex flex-col gap-4">
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="relative size-20 rounded-full bg-gray-100 border-2 border-dashed border-gray-300 hover:border-gray-400 flex items-center justify-center overflow-hidden transition-colors"
                >
                  {iconPreview ? (
                    <img
                      src={iconPreview}
                      alt="Group icon preview"
                      className="size-full object-cover"
                    />
                  ) : (
                    <PlusIcon className="size-6 text-gray-400" />
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleIconChange}
                  className="hidden"
                />
              </div>
              <Text variant="small" className="text-center text-gray-500">
                {t('forms:groupIcon')}
              </Text>

              <form.Field
                name="name"
                children={(field) => (
                  <div>
                    <label>
                      <Text variant="small" className="text-black!">
                        {t('forms:groupName')}
                      </Text>
                    </label>
                    <Input
                      id={field.name}
                      placeholder={t('forms:groupNamePlaceholder')}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                      className={cn(
                        field.state.meta.errors.length > 0
                          ? 'border-destructive'
                          : '',
                        'mt-2',
                      )}
                      disabled={isLoading}
                    />
                    <FieldInfo field={field} />
                  </div>
                )}
              />

              <form.Field
                name="description"
                children={(field) => (
                  <div>
                    <label>
                      <Text variant="small" className="text-black!">
                        {t('forms:groupDescription')}
                      </Text>
                    </label>
                    <Textarea
                      id={field.name}
                      placeholder={t('forms:groupDescriptionPlaceholder')}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                      className="mt-2 min-h-[80px]"
                      disabled={isLoading}
                    />
                  </div>
                )}
              />
            </div>

            <form.Subscribe
              selector={(state) => [state.canSubmit, state.isSubmitting]}
              children={([canSubmit]) => (
                <Button
                  className="flex justify-center items-center gap-2 mt-6"
                  type="submit"
                  disabled={!canSubmit || isLoading}
                >
                  {isLoading ? t('common:loading') : t('common:submit')}
                </Button>
              )}
            />
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
