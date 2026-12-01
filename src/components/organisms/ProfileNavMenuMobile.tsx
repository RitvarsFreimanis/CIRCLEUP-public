import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useReportDialog } from './ReportDialog'

import ArrowRightIcon from '@/assets/icons/arrow-right.svg?react'
import ExclamationIcon from '@/assets/icons/exclamation.svg?react'
import { Text } from '@/components/atoms/Text'
import { useAuth } from '@/hooks/useAuth'
import { useHasIncompleteTasks } from '@/hooks/useTasks'

export const ProfileNavMenuMobile = () => {
  const { t } = useTranslation(['profile', 'common'])
  const { logout } = useAuth()
  const { data: hasIncompleteTasks } = useHasIncompleteTasks()

  const navigationItems = [
    { title: t('myTasks'), path: '/profile/my-tasks' },
    { title: t('myPosts'), path: '/profile/my-posts/saved' },
    { title: t('myGroups'), path: '/profile/my-groups' },
    { title: t('profile:myEvents'), path: '/profile/my-events' },
    { title: t('invites'), path: '/profile/invites' },
    { title: t('smartBin'), path: '/profile/smartbin' },
    { title: t('settings'), path: '/profile/settings' },
  ]

  const handleSignOut = () => {
    logout()
  }

  const { open } = useReportDialog()

  return (
    <div className="flex flex-col gap-3 w-full">
      {navigationItems.map((item) => {
        const isMyTasks = item.path === '/profile/my-tasks'
        return (
          <Link
            key={item.path}
            to={item.path}
            className="w-full bg-white shadow-5 rounded-[10px] flex items-center justify-between p-5"
          >
            <div className="flex items-center gap-2">
              <Text className="text-black! font-bold!">{item.title}</Text>
              {isMyTasks && hasIncompleteTasks && (
                <ExclamationIcon className="size-6" />
              )}
            </div>
            <ArrowRightIcon className="size-5" />
          </Link>
        )
      })}
      <button
        onClick={() => open()}
        className="w-full bg-white shadow-5 rounded-[10px] flex items-center justify-between p-5"
      >
        <Text className="text-black! font-bold!">
          {t('common:reportProblem')}
        </Text>
      </button>
      <button
        onClick={handleSignOut}
        className="w-full bg-white shadow-5 rounded-[10px] flex items-center justify-between p-5"
      >
        <Text className="text-black! font-bold!">{t('signOut')}</Text>
      </button>
    </div>
  )
}
