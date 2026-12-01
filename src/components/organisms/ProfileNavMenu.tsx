import { Link, useLocation } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import ArrowRightIcon from '@/assets/icons/arrow-right.svg?react'
import ExclamationIcon from '@/assets/icons/exclamation.svg?react'
import { Text } from '@/components/atoms/Text'
import { useHasIncompleteTasks } from '@/hooks/useTasks'

const getNavigationItems = (t: any) => [
  { title: t('profile:myProfile'), path: '/profile/view/0' },
  { title: t('profile:myTasks'), path: '/profile/my-tasks' },
  {
    title: t('profile:myPosts'),
    path: '/profile/my-posts/posted',
    altPath: '/profile/my-posts/saved',
  },
  { title: t('profile:myGroups'), path: '/profile/my-groups' },
  { title: t('profile:myEvents'), path: '/profile/my-events' },
  { title: t('profile:invites'), path: '/profile/invites' },
  { title: t('profile:smartBin'), path: '/profile/smartbin' },
  { title: t('profile:settings'), path: '/profile/settings' },

]

export const ProfileNavMenu = () => {
  const { t } = useTranslation(['profile'])
  const location = useLocation()
  const currentPath = location.pathname
  const navigationItems = getNavigationItems(t)
  const { data: hasIncompleteTasks } = useHasIncompleteTasks()

  return (
    <div className="z-30 max-md:hidden fixed right-[22px] inset-y-[34px] w-[calc(20%-40px)]">
      <Text variant="h3" className="text-black! my-11 text-center">
        Profile
      </Text>
      <nav className="flex flex-col gap-1 w-full">
        {navigationItems.map((item) => {
          const isActive =
            currentPath === item.path || currentPath === item.altPath
          const isMyTasks = item.path === '/profile/my-tasks'
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center justify-between p-3 rounded-[10px] transition-colors ${isActive ? 'bg-white' : ''
                }`}
            >
              <div className="flex items-center gap-2">
                <Text className={isActive ? 'text-primary! font-bold!' : ''}>
                  {item.title}
                </Text>
                {isMyTasks && hasIncompleteTasks && (
                  <ExclamationIcon className="size-6" />
                )}
              </div>
              <ArrowRightIcon
                className={`${isActive ? 'text-primary' : 'text-grey'} size-5 shrink-0`}
              />
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
