import { useForm } from '@tanstack/react-form'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Button } from '../atoms/Button'
import { Checkbox } from '../atoms/Checkbox'
import { Icon } from '../atoms/Icon'
import { Input } from '../atoms/Input'
import { Text } from '../atoms/Text'

import { useAuth } from '@/hooks/useAuth'
import { FieldInfo, cn } from '@/utils/utils'

export function SignupForm() {
  const { t } = useTranslation(['auth', 'validation', 'common'])
  const { signup, loading, error } = useAuth()

  const signupSchema = z
    .object({
      name: z.string().nonempty(t('validation:nameRequired')),
      email: z.string().email(t('validation:emailInvalid')),
      password: z.string().nonempty(t('validation:passwordRequired')),
      confirmPassword: z.string().nonempty(t('validation:confirmPassword')),
      privacyPolicy: z.literal(true, {
        errorMap: () => ({
          message: t('validation:privacyPolicyRequired'),
        }),
      }),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: t('validation:passwordMismatch'),
      path: ['confirmPassword'],
    })

  const form = useForm({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      privacyPolicy: false,
    },
    validators: { onSubmit: signupSchema },
    onSubmit: async ({ value }) => {
      await signup(value)
      return null
    },
  })

  const isLoading = form.state.isSubmitting || loading

  return (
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
            <Input
              id={field.name}
              placeholder={t('auth:namePlaceholder')}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(e) => field.handleChange(e.target.value)}
              icon={<Icon name="user" />}
              className={
                field.state.meta.errors.length > 0 ? 'border-destructive' : ''
              }
            />
            <FieldInfo field={field} />
          </>
        )}
      />

      <form.Field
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
              className={cn(
                'mt-3',
                field.state.meta.errors.length > 0 ? 'border-destructive' : '',
              )}
            />
            <FieldInfo field={field} />
          </>
        )}
      />

      <form.Field
        name="password"
        children={(field) => (
          <>
            <Input
              id={field.name}
              placeholder={t('auth:passwordPlaceholder')}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(e) => field.handleChange(e.target.value)}
              icon={<Icon name="lock" />}
              type="password"
              className={cn(
                'mt-3',
                field.state.meta.errors.length > 0 ? 'border-destructive' : '',
              )}
            />
            <FieldInfo field={field} />
          </>
        )}
      />

      <form.Field
        name="confirmPassword"
        children={(field) => (
          <>
            <Input
              id={field.name}
              placeholder={t('auth:confirmPasswordPlaceholder')}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(e) => field.handleChange(e.target.value)}
              icon={<Icon name="lock" />}
              type="password"
              className={cn(
                'mt-3',
                field.state.meta.errors.length > 0 ? 'border-destructive' : '',
              )}
            />
            <FieldInfo field={field} />
          </>
        )}
      />

      <form.Field
        name="privacyPolicy"
        children={(field) => (
          <div className="my-4 text-center">
            <div className="flex justify-center items-center gap-2 ">
              <Checkbox
                className="size-4"
                checked={field.state.value}
                onCheckedChange={(checked) =>
                  field.handleChange(Boolean(checked))
                }
              />
              <span className="whitespace-nowrap">
                <Text className="text-[12px]!" as="span">
                  {t('privacyPolicy1')}{' '}
                </Text>

                <button
                  type="button"
                  onClick={() => window.open('/privacy-policy', '_blank')}
                >
                  <Text className="underline text-[12px]!" as="span">
                    {t('privacyPolicy2')}
                  </Text>
                </button>
              </span>
            </div>
            <FieldInfo field={field} />
          </div>
        )}
      />

      <form.Subscribe
        selector={(state) => [state.canSubmit, state.isSubmitting]}
        children={([canSubmit]) => (
          <Button type="submit" disabled={!canSubmit || isLoading}>
            {isLoading ? t('common:loading') : t('auth:createAccount')}
          </Button>
        )}
      />

      {error && (
        <div className="flex justify-center">
          <Text
            variant="secondary-small"
            className="text-destructive! mt-4 text-center"
          >
            {error}
          </Text>
        </div>
      )}

      <div className="flex gap-2.5 mt-6 justify-center">
        <Text variant="small">{t('auth:haveAccount')}</Text>
        <Link
          to="/login"
          className="font-medium! text-primary text-sm align-baseline leading-none bg-transparent border-0 p-0 cursor-pointer"
        >
          {t('auth:login')}
        </Link>
      </div>
    </form>
  )
}
