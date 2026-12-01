import { Link, createFileRoute } from '@tanstack/react-router'
import { useForm } from '@tanstack/react-form'
import { z } from 'zod'
import { useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'

import mobileForgotPasswordBg from '@/assets/images/mobile-forgot-password-bg.svg'
import desktopForgotPasswordBg from '@/assets/images/desktop-forgot-password-bg.svg'
import { Icon } from '@/components/atoms/Icon'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'
import { Button } from '@/components/atoms/Button'
import { FieldInfo } from '@/utils/utils'
import { useAuth } from '@/hooks/useAuth'

export const Route = createFileRoute('/forgot-password')({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['auth', 'validation', 'common'])
  const [step, setStep] = useState<'email' | 'reset'>('email')
  const [email, setEmail] = useState('')
  const { forgotPassword, confirmPasswordReset, loading, error } = useAuth()

  const emailSchema = z.object({
    email: z.string().email(t('validation:emailInvalid')),
  })

  const resetPasswordSchema = z
    .object({
      code: z.string().min(6, t('validation:fieldRequired')),
      newPassword: z.string().min(8, t('validation:passwordTooShort')),
      confirmPassword: z.string(),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: t('validation:passwordMismatch'),
      path: ['confirmPassword'],
    })

  const emailForm = useForm({
    defaultValues: { email: '' },
    validators: { onSubmit: emailSchema },
    onSubmit: async ({ value }) => {
      const result = await forgotPassword({ email: value.email })
      if (result.success) {
        setEmail(value.email)
        setStep('reset')
        toast.info(t('auth:resetCodeSent'))
      } else {
        toast.error(result.message || t('common:error'))
      }
    },
  })

  const resetForm = useForm({
    defaultValues: { code: '', newPassword: '', confirmPassword: '' },
    validators: { onSubmit: resetPasswordSchema },
    onSubmit: async ({ value }) => {
      const result = await confirmPasswordReset({
        email,
        code: value.code,
        newPassword: value.newPassword,
      })
      if (!result.success) {
        toast.error(result.message || t('common:error'))
      }
    },
  })

  const isLoading =
    emailForm.state.isSubmitting || resetForm.state.isSubmitting || loading

  return (
    <div className="relative w-full px-10 pt-10 md:pt-40 pb-8 flex flex-col items-center">
      <img
        src={mobileForgotPasswordBg}
        className="md:hidden fixed inset-0 w-screen -z-10"
      />
      <img
        src={desktopForgotPasswordBg}
        className="max-md:hidden absolute inset-0 w-screen h-screen -z-10"
      />

      <Link to="/login" viewTransition={{ types: ['slide-right'] }}>
        <div className="absolute top-4 left-4 md:top-5 md:left-80 bg-background rounded-full p-2 shadow-3">
          <Icon name="arrowLeft" />
        </div>
      </Link>
      <div className="px-5 pb-12 pt-10 bg-background border rounded-2xl shadow-3">
        <Text
          variant="h1"
          className="text-center text-black! whitespace-nowrap"
        >
          {step === 'email'
            ? t('auth:forgotPassword')
            : t('auth:resetPassword')}
        </Text>
        <Text variant="small" className="text-center mt-3" as="p">
          {step === 'email'
            ? t('auth:forgotPasswordDescription')
            : t('auth:resetPasswordDescription')}
        </Text>

        {step === 'email' ? (
          <form
            className="mt-7"
            onSubmit={(e) => {
              e.preventDefault()
              emailForm.handleSubmit()
            }}
          >
            <emailForm.Field
              name="email"
              children={(field) => (
                <>
                  <Input
                    id={field.name}
                    placeholder={t('auth:emailPlaceholder')}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    icon={<Icon name="email" />}
                    type="email"
                    className={
                      field.state.meta.errors.length > 0
                        ? 'border-destructive'
                        : ''
                    }
                    disabled={isLoading}
                  />
                  <FieldInfo field={field} />
                </>
              )}
            />

            <emailForm.Subscribe
              selector={(state) => [state.canSubmit, state.isSubmitting]}
              children={([canSubmit]) => (
                <Button
                  className="mt-7 shadow-7"
                  type="submit"
                  disabled={!canSubmit || isLoading}
                >
                  {isLoading ? t('common:loading') : t('common:continue')}
                </Button>
              )}
            />
          </form>
        ) : (
          <form
            className="mt-7"
            onSubmit={(e) => {
              e.preventDefault()
              resetForm.handleSubmit()
            }}
          >
            <resetForm.Field
              name="code"
              children={(field) => (
                <>
                  <Input
                    id={field.name}
                    placeholder={t('auth:resetCodePlaceholder')}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    icon={<Icon name="lock" />}
                    type="text"
                    autoComplete="one-time-code"
                    className={
                      field.state.meta.errors.length > 0
                        ? 'border-destructive'
                        : ''
                    }
                    disabled={isLoading}
                  />
                  <FieldInfo field={field} />
                </>
              )}
            />

            <resetForm.Field
              name="newPassword"
              children={(field) => (
                <>
                  <Input
                    id={field.name}
                    placeholder={t('auth:newPasswordPlaceholder')}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    icon={<Icon name="lock" />}
                    type="password"
                    autoComplete="new-password"
                    className={
                      field.state.meta.errors.length > 0
                        ? 'border-destructive mt-3'
                        : 'mt-3'
                    }
                    disabled={isLoading}
                  />
                  <FieldInfo field={field} />
                </>
              )}
            />

            <resetForm.Field
              name="confirmPassword"
              children={(field) => (
                <>
                  <Input
                    id={field.name}
                    placeholder={t('auth:confirmNewPasswordPlaceholder')}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    icon={<Icon name="lock" />}
                    type="password"
                    autoComplete="new-password"
                    className={
                      field.state.meta.errors.length > 0
                        ? 'border-destructive mt-3'
                        : 'mt-3'
                    }
                    disabled={isLoading}
                  />
                  <FieldInfo field={field} />
                </>
              )}
            />

            <resetForm.Subscribe
              selector={(state) => [state.canSubmit, state.isSubmitting]}
              children={([canSubmit]) => (
                <Button
                  className="mt-7 shadow-7"
                  type="submit"
                  disabled={!canSubmit || isLoading}
                >
                  {isLoading ? t('common:loading') : t('auth:resetPassword')}
                </Button>
              )}
            />
          </form>
        )}
      </div>
      <div className="w-screen h-2 bg-accent fixed bottom-0 -z-10" />
    </div>
  )
}
