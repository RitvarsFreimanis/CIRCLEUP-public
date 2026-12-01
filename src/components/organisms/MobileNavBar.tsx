import { Link, useLocation } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { getAnalytics, logEvent } from 'firebase/analytics'

import ChallengesIcon from '@/assets/icons/challenges.svg?react'
import ExclamationIcon from '@/assets/icons/exclamation.svg?react'
import FeedIcon from '@/assets/icons/feed.svg?react'
import { BookOpen } from 'lucide-react'
import UserIcon from '@/assets/icons/user.svg?react'
import PlusIcon from '@/assets/icons/plus.svg?react'
import { useHasIncompleteTasks } from '@/hooks/useTasks'

interface MobileNavBarProps { onOpenNewPost: () => void }

export const MobileNavBar = ({ onOpenNewPost }: MobileNavBarProps) => {
  const { t } = useTranslation(['common'])
  const location = useLocation().pathname.replace(/\/+$/, '') || '/'
  const { data: hasIncompleteTasks } = useHasIncompleteTasks()
  const onCommunity = location === '/community' || location.startsWith('/community/')
  const onProfile = location === '/' || location.startsWith('/profile')
  const navClass = (active: boolean) => `${active ? 'text-primary' : 'text-grey'} flex items-center flex-col text-xs p-2.5 gap-[5px]`

  return (
    <div id="mobile-nav" className="relative z-30 shrink-0 md:hidden rounded-t-[20px] bg-white" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      <div className="relative shadow-8 flex px-3.5 bg-white rounded-t-[20px] w-full justify-between">
        {onCommunity && (
          <button type="button" onClick={() => {
            logEvent(getAnalytics(), 'story_create_modal_opened', {
              source: 'mobile_navbar', environment: import.meta.env.MODE, app_version: 'gen2',
            })
            onOpenNewPost()
          }} className="absolute size-[45px] rounded-full flex items-center justify-center bg-accent text-primary shadow-1 left-1/2 -translate-x-1/2 -translate-y-1/2"
            aria-label={t('common:createPost')}>
            <PlusIcon className="size-[21px]" />
          </button>
        )}
        <Link to="/community" className={navClass(onCommunity)}>
          <FeedIcon className="size-[15px]" />{t('common:stories')}
        </Link>
        <Link to="/challenges" className={navClass(location.startsWith('/challenges'))}>
          <ChallengesIcon className="size-[15px]" />{t('common:challenges')}
        </Link>
        <Link to="/resources/learning" className={navClass(location.startsWith('/resources/learning'))}>
          <BookOpen className="size-[15px]" /><span className="max-w-20 text-center leading-tight">{t('common:learningMaterials', { defaultValue: 'Learning materials' })}</span>
        </Link>
        <Link to="/" className={`${navClass(onProfile)} relative`}>
          <UserIcon className="size-[15px]" />{t('common:profile')}
          {hasIncompleteTasks && <ExclamationIcon className="size-4 absolute top-1 right-1" />}
        </Link>
      </div>
    </div>
  )
}
