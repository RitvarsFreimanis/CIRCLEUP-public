import { useTranslation } from 'react-i18next'
import {
  Link,
  Outlet,
  createFileRoute,
  redirect,
  useMatchRoute,
} from '@tanstack/react-router'

import circleUp from '@/assets/images/circle-up.svg'
import desktopLoginBg from '@/assets/images/desktop-login-bg.svg'
import mobileLoginBg from '@/assets/images/mobile-login-bg.svg'
import { Icon } from '@/components/atoms/Icon'
import { SectionTab } from '@/components/atoms/SectionTab'
import { Text } from '@/components/atoms/Text'
import { LanguageSwitcher } from '@/components/organisms/LanguageSwitcher'

export const Route = createFileRoute('/_auth')({
  beforeLoad: ({ context }) => {
    if (context.isAuthed) {
      throw redirect({
        to: '/',
      })
    }
  },
  component: AuthLayout,
})

function AuthLayout() {
  const { t } = useTranslation(['auth'])
  const matchRoute = useMatchRoute()
  const isLogin = matchRoute({ to: '/login' })
  const isSignup = matchRoute({ to: '/signup' })
  return (
    <div className="relative w-full px-10 pt-10 md:pt-40 pb-8 flex flex-col items-center">
      <img
        src={mobileLoginBg}
        className="md:hidden fixed inset-0 w-screen -z-10"
      />
      <img
        src={desktopLoginBg}
        className="max-md:hidden absolute inset-0 w-screen h-screen -z-10"
      />
      <div className="absolute top-4 right-4 md:top-20 md:right-40">
        <LanguageSwitcher />
      </div>
      <div className="flex w-full justify-center mb-10">
        <img src={circleUp} />
      </div>
      <div className="px-5 pb-12 pt-10 bg-background border rounded-2xl shadow-3 w-full md:max-w-[300px]">
        <div className="flex gap-6 mb-6 justify-center">
          <Link to="/login">
            <SectionTab label={t('login')} selected={!!isLogin} />
          </Link>
          <Link to="/signup">
            <SectionTab label={t('signup')} selected={!!isSignup} />
          </Link>
        </div>

        <Outlet />
        {/* <div className="bg-border w-full h-px mt-6 mb-8" /> */}
        {/* <SocialLogin /> */}
      </div>
      <div className="w-screen h-2 bg-accent fixed bottom-0 -z-10" />
    </div>
  )
}

function SocialLogin() {
  return (
    <div className="w-full flex flex-col items-center">
      <Text variant="small" className="mb-5">
        Or continue with
      </Text>
      <div className="flex gap-4">
        <div className="bg-background shadow-4 rounded-full p-2.5">
          <Icon size={16} name="google" />
        </div>

        <div className="bg-background shadow-4 rounded-full p-2.5">
          <Icon size={16} name="facebook" />
        </div>

        <div className="bg-background shadow-4 rounded-full p-2.5">
          <Icon size={16} name="apple" />
        </div>
      </div>
    </div>
  )
}
