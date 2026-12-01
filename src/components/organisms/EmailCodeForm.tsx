import { useForm } from '@tanstack/react-form'
import { useTranslation } from 'react-i18next'
import { REGEXP_ONLY_DIGITS } from 'input-otp'
import { z } from 'zod'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '../atoms/InputOtp'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { FieldInfo } from '@/utils/utils'

export function EmailCodeForm({
  onSubmit,
  onResend,
  isLoading: isLoadingExternal,
  serverError,
}: {
  onSubmit: (code: string) => void
  onResend: () => void
  isLoading: boolean
  serverError: string | null
}) {
  const { t } = useTranslation(['auth', 'common'])

  const emailCodeSchema = z.object({
    code: z.string().max(6).min(6),
  })

  const form = useForm({
    defaultValues: { code: '' },
    validators: { onSubmit: emailCodeSchema },
    onSubmit: ({ value }) => {
      onSubmit(value.code)
      return null
    },
  })

  const isLoading = form.state.isSubmitting || isLoadingExternal

  return (
    <div className="mt-28 w-full max-w-80">
      <Text variant="h3" className="text-[32px]! text-center text-black!">
        {t('auth:twoFactor')}
      </Text>
      <Text variant="small" className="text-center mt-3" as="p">
        {t('auth:enterAuthCode')}
      </Text>

      <form
        className="mt-7"
        onSubmit={(e) => {
          e.preventDefault()
          form.handleSubmit()
        }}
      >
        <form.Field
          name="code"
          children={(field) => (
            <>
              <div className="flex justify-center bg-white p-2 rounded-2xl">
                <InputOTP
                  maxLength={6}
                  pattern={REGEXP_ONLY_DIGITS}
                  value={field.state.value}
                  onChange={(value) => field.handleChange(value)}
                >
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                  </InputOTPGroup>
                  <InputOTPGroup>
                    <InputOTPSlot index={1} />
                  </InputOTPGroup>
                  <InputOTPGroup>
                    <InputOTPSlot index={2} />
                  </InputOTPGroup>
                  <InputOTPGroup>
                    <InputOTPSlot index={3} />
                  </InputOTPGroup>
                  <InputOTPGroup>
                    <InputOTPSlot index={4} />
                  </InputOTPGroup>
                  <InputOTPGroup>
                    <InputOTPSlot index={5} />
                  </InputOTPGroup>
                </InputOTP>
              </div>

              <div className="flex justify-center">
                <FieldInfo field={field} />
              </div>
            </>
          )}
        />

        <form.Subscribe
          selector={(state) => [state.canSubmit, state.isSubmitting]}
          children={([canSubmit]) => (
            <Button
              className="mt-6 shadow-8"
              type="submit"
              disabled={!canSubmit || isLoading}
            >
              {isLoading ? t('common:loading') : t('auth:verify')}
            </Button>
          )}
        />

        {serverError && (
          <div className="flex justify-center">
            <Text
              variant="secondary-small"
              className="text-destructive! mt-4 text-center"
            >
              {serverError}
            </Text>
          </div>
        )}

        <div className="flex justify-center mt-4">
          <Button variant="secondary" onClick={onResend} disabled={isLoading}>
            {t('auth:resendCode')}
          </Button>
        </div>
      </form>
    </div>
  )
}
