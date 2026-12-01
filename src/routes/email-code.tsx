import { Link, createFileRoute, redirect } from '@tanstack/react-router'

import mobileForgotPasswordBg from '@/assets/images/mobile-forgot-password-bg.svg'
import desktopForgotPasswordBg from '@/assets/images/desktop-forgot-password-bg.svg'
import { EmailCodeForm } from '@/components/organisms/EmailCodeForm'
import { useAuth } from '@/hooks/useAuth'
import { Icon } from '@/components/atoms/Icon'

export const Route = createFileRoute('/email-code')({
  beforeLoad: ({ context }) => {
    if (context.isAuthed) {
      throw redirect({
        to: '/',
      })
    }
  },
  component: EmailCodePage,
})

function EmailCodePage() {
  const { confirmCode, resendCode, error, loading } = useAuth()
  return (
    <div className="relative w-full px-10 pt-10 md:pt-40 pb-8 flex flex-col items-center">
      <img
        src={mobileForgotPasswordBg}
        className="md:hidden fixed inset-0 w-screen -z-10 top-10"
      />
      <img
        src={desktopForgotPasswordBg}
        className="max-md:hidden absolute inset-0 w-screen h-screen -z-10 top-20"
      />

      <Link to="/login" viewTransition={{ types: ['slide-right'] }}>
        <div className="absolute top-4 left-4 md:top-5 md:left-80 bg-background rounded-full p-2 shadow-3">
          <Icon name="arrowLeft" />
        </div>
      </Link>
      <EmailCodeForm
        onSubmit={confirmCode}
        onResend={resendCode}
        isLoading={loading}
        serverError={error}
      />
      <div className="w-screen h-2 bg-accent fixed bottom-0 -z-10" />
    </div>
  )
}
