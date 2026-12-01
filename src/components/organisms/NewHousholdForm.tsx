import { useForm } from '@tanstack/react-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/atoms/Button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/Dialog'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'
import { FieldInfo, cn } from '@/utils/utils'

import { useCreateHousehold } from '@/hooks/useHousehold'

interface NewHousholdFormProps {
  onComplete?: () => void
  dialogOpen: boolean
  setDialogOpen: (newState: boolean) => void
}

export const NewHousholdForm = ({
  onComplete,
  dialogOpen,
  setDialogOpen,
}: NewHousholdFormProps) => {
  const { t } = useTranslation(['households', 'validation', 'common'])
  const createHousehold = useCreateHousehold()

  const householdSchema = z.object({
    name: z.string().min(3, t('validation:householdNameTooShort')),
  })

  const form = useForm({
    defaultValues: {
      name: '',
    },
    validators: { onSubmit: householdSchema },
    onSubmit: async ({ value }) => {
      try {
        await createHousehold.mutateAsync({
          name: value.name,
        })
        onComplete?.()
        setDialogOpen(false)
        toast.success(t('households:createdSuccessfully'))
      } catch (error) {
        toast.error(t('households:creationFailed'), {
          description: String(error),
        })
        console.error(error)
      }
    },
  })

  const isLoading = form.state.isSubmitting

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('households:createHousehold')}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            form.handleSubmit()
          }}
        >
          <form.Field
            name="name"
            children={(field) => (
              <>
                <label>
                  <Text variant="small" className="text-black!">
                    {t('households:householdName')}
                  </Text>
                </label>
                <Input
                  id={field.name}
                  placeholder={t('households:enterHouseholdInfo')}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  className={cn(
                    field.state.meta.errors.length > 0
                      ? 'border-destructive'
                      : '',
                    'mt-2 mb-2',
                  )}
                  disabled={isLoading}
                />

                <Text variant="small" className="text-gray-500 mb-2">
                  {t('households:householdNameHint')}
                </Text>

                <FieldInfo field={field} />
              </>
            )}
          />

          <form.Subscribe
            selector={(state) => [state.canSubmit, state.isSubmitting]}
            children={([canSubmit]) => (
              <Button
                className="flex justify-center items-center gap-2 mt-2"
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
  )
}
