import { Link, useLocation } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { getAnalytics, logEvent } from 'firebase/analytics'

import BookmarkIcon from '@/assets/icons/bookmark.svg?react'
import ChallengesIcon from '@/assets/icons/challenges.svg?react'
import ExclamationIcon from '@/assets/icons/exclamation.svg?react'
import FeedIcon from '@/assets/icons/feed.svg?react'
import PlusIcon from '@/assets/icons/plus.svg?react'
import UserIcon from '@/assets/icons/user.svg?react'
import { BookOpen } from 'lucide-react'
import circleUpClean from '@/assets/images/circle-up-clean.svg'
import { Text } from '@/components/atoms/Text'
import { useHasIncompleteTasks } from '@/hooks/useTasks'

interface DesktopNavBarProps { onOpenNewPost: () => void }

export const DesktopNavBar = ({ onOpenNewPost }: DesktopNavBarProps) => {
  const { t } = useTranslation(['common', 'auth'])
  const location = useLocation().pathname.replace(/\/+$/, '') || '/'
  const { data: hasIncompleteTasks } = useHasIncompleteTasks()
  const onCommunity = location === '/community' || location.startsWith('/community/')
  const onProfile = location === '/' || (location.startsWith('/profile') && location !== '/profile/my-posts/saved')
  const navClass = (active: boolean) => `${active ? 'text-primary bg-super-light-grey' : 'text-grey'} flex items-center text-base p-3 gap-4 font-semibold transition-all hover:bg-super-light-grey rounded-[10px]`


  return (
    <div className="z-30 max-md:hidden fixed left-[22px] inset-y-[34px] w-[20%]">
      <div className="flex flex-col relative shadow-8 border p-3 pb-10 bg-white rounded-2xl h-full">
        <Link to="/" className="h-[140px] bg-super-light-grey rounded-2xl flex items-center justify-center">
          <img src={circleUpClean} alt="CircleUp" />
        </Link>
        <div className="flex flex-col border mt-3 rounded-2xl gap-5 p-4">
          <Link to="/community" className={navClass(onCommunity)}>
            <FeedIcon className="size-6" />{t('common:stories')}
          </Link>
          <Link to="/challenges" className={navClass(location.startsWith('/challenges'))}>
            <ChallengesIcon className="size-6" />{t('common:challenges')}
          </Link>
          <Link to="/resources/learning" className={navClass(location.startsWith('/resources/learning'))}>
            <BookOpen className="size-6" />{t('common:learningMaterials', { defaultValue: 'Learning materials' })}
          </Link>
          <Link to="/" className={`${navClass(onProfile)} ${onProfile ? 'stroke-primary' : ''} relative`}>
            <UserIcon className="size-6" />{t('common:profile')}
            {hasIncompleteTasks && <ExclamationIcon className="size-6 absolute top-1/2 -translate-y-1/2 right-2 stroke-[#FEA621]" />}
          </Link>
          <Link to="/profile/my-posts/$mode" params={{ mode: 'saved' }} className={navClass(location === '/profile/my-posts/saved')}>
            <BookmarkIcon className="size-6" />{t('common:savedPosts')}
          </Link>
        </div>

        {onCommunity && (
          <button type="button" onClick={() => {
            logEvent(getAnalytics(), 'story_create_modal_opened', {
              source: 'desktop_navbar', environment: import.meta.env.MODE, app_version: 'gen2',
            })
            onOpenNewPost()
          }} className="cursor-pointer rounded-[10px] bg-super-light-grey py-10 flex flex-col items-center gap-5 mt-6">
            <div className="rounded-full size-[45px] bg-accent flex justify-center items-center">
              <PlusIcon className="size-[21px] text-primary" />
            </div>
            <Text variant="ui-label" className="text-black!">{t('common:createPost')}</Text>
          </button>
        )}

      </div>
    </div>
  )
}
