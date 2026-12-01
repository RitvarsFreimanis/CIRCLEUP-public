import {
  Outlet,
  createRootRouteWithContext,
  redirect,
} from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useEffect } from 'react'
import { toast } from 'sonner'
import type { Schema } from 'amplify/data/resource'
import { ReportDialogProvider } from '@/components/organisms/ReportDialog'
import { DefaultCatchBoundary } from '@/components/organisms/DefaultCatchBoundary'
import { NotFound } from '@/components/organisms/NotFound'

type UserProfile = Schema['UserProfile']['type']

export interface AppContext {
  isAuthed: boolean
  onboardingCompleted: boolean
  token: string
  userId: string
  userCountry: string
  userData?: UserProfile
  isAdmin: boolean
}
export const Route = createRootRouteWithContext<AppContext>()({
  errorComponent: DefaultCatchBoundary,
  notFoundComponent: NotFound,
  beforeLoad: ({ context, location }) => {
    // Handle invite links globally
    if (location.pathname.includes('/invite/')) {
      const inviteId = location.pathname.replace(/\/+$/, '').split('/').pop()

      if (inviteId && inviteId !== 'invite') {
        sessionStorage.setItem('pendingInviteId', inviteId)
        sessionStorage.setItem('isAuthedForInvite', String(context.isAuthed))

        if (context.isAuthed) {
          throw redirect({
            to: '/profile/invites',
            search: {
              id: inviteId,
            },
          })
        } else {
          throw redirect({
            to: '/signup',
          })
        }
      }
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return (
    <ReportDialogProvider>
      <InviteToastHandler />
      <Outlet />
    </ReportDialogProvider>
  )
}

function InviteToastHandler() {
  const { t } = useTranslation('auth')

  useEffect(() => {
    const inviteId = sessionStorage.getItem('pendingInviteId')
    const isAuthed = sessionStorage.getItem('isAuthedForInvite') === 'true'

    if (inviteId) {
      if (isAuthed) {
        toast.success(t('inviteFound'))
      } else {
        toast.info(t('pleaseSignUpToJoin'))
      }
    }
  }, [t])

  return null
}
