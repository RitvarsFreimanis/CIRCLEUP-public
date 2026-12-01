import { useForm } from '@tanstack/react-form'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Button } from '../atoms/Button'
import { Icon } from '../atoms/Icon'
import { Input } from '../atoms/Input'
import { Text } from '../atoms/Text'

import { useAuth } from '@/hooks/useAuth'
import { FieldInfo, cn } from '@/utils/utils'

export function LoginForm() {
  const { t } = useTranslation(['auth', 'validation', 'common'])
  const { login, loading, error } = useAuth()

  const loginSchema = z.object({
    email: z.string().email(t('validation:emailInvalid')),
    password: z.string().nonempty(t('validation:passwordRequired')),
  })

  const form = useForm({
    defaultValues: { email: '', password: '' },
    validators: { onSubmit: loginSchema },
    onSubmit: ({ value }) => {
      login(value)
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
                field.state.meta.errors.length > 0 ? 'border-destructive' : ''
              }
              disabled={isLoading}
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
              disabled={isLoading}
            />
            <FieldInfo field={field} />
          </>
        )}
      />

      <Link to="/forgot-password" viewTransition={{ types: ['slide-left'] }}>
        <Text variant="small" className="text-right mt-2.5 w-full" as="p">
          {t('auth:forgotPassword')}
        </Text>
      </Link>

      <form.Subscribe
        selector={(state) => [state.canSubmit, state.isSubmitting]}
        children={([canSubmit]) => (
          <Button
            className="mt-6 flex justify-center items-center gap-2"
            type="submit"
            disabled={!canSubmit || isLoading}
          >
            {isLoading ? t('common:loading') : t('auth:login')}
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
        <Text variant="small">{t('auth:noAccount')}</Text>
        <Link
          to="/signup"
          className="font-medium! text-primary text-sm align-baseline leading-none bg-transparent border-0 p-0 cursor-pointer"
        >
          {t('auth:signup')}
        </Link>
      </div>
    </form>
  )
}
