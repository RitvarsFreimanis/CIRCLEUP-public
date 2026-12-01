import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CalendarDays, Users, Image as ImageIcon, ArrowRight } from 'lucide-react'
import type { Schema } from 'amplify/data/resource'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { FeedPost, StoryImages } from '@/components/organisms/FeedPost'
import { useImages } from '@/hooks/useImages'
import { useStories } from '@/hooks/useStories'
import { useUserGroups } from '@/hooks/useGroups'
import { useProfileEvents } from '@/hooks/useProfileDashboardData'
import { recentProfileEvents } from '@/utils/profileDashboard'

type Story = Schema['Story']['type']
type Group = Schema['Group']['type']
const card = 'rounded-2xl bg-white p-4 shadow-sm md:p-6'

export function ProfilePreviews({ userId, savedIds }: { userId: string; savedIds: string[] }) {
  const { t } = useTranslation(['profile', 'common'])
  const [mode, setMode] = useState<'posted' | 'saved'>('posted')
  const [selectedStory, setSelectedStory] = useState<Story | null>(null)
  const posted = useStories({ filter: { owner: userId } })
  const saved = useStories({ filter: { ids: savedIds }, enabled: savedIds.length > 0 })
  const source = mode === 'posted' ? posted : saved
  const savedSet = new Set(savedIds)
  const stories: Story[] = mode === 'saved'
    ? (source.data || []).filter(story => savedSet.has(story.id))
    : source.data || []
  const sortedStories = [...stories].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 3)
  const groupsQuery = useUserGroups()
  const groups = (groupsQuery.data?.allGroups || []) as Group[]
  const uniqueGroups = [...new Map(groups.map(group => [group.id, group])).values()].slice(0, 3)
  const eventQuery = useProfileEvents(userId)
  const events = recentProfileEvents(eventQuery.data || [])
  const viewAll = t('profile:viewAll')
  return (
    <>
      <section className={card} aria-labelledby="profile-stories">
        <div className="flex items-center justify-between gap-3">
          <h2 id="profile-stories" className="text-lg font-bold text-black">{t('profile:dashboard.myStories', { defaultValue: 'My stories' })}</h2>
          <Link to="/profile/my-posts/$mode" params={{ mode }} className="text-xs font-semibold text-primary">{viewAll} →</Link>
        </div>
        <div className="mt-3 flex gap-2">
          {(['posted', 'saved'] as const).map(tab => <button key={tab} type="button" onClick={() => setMode(tab)} aria-pressed={mode === tab}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${mode === tab ? 'bg-teal-50 text-primary' : 'text-gray-500'}`}>
            {tab === 'posted' ? t('profile:dashboard.posted', { defaultValue: 'Posted' }) : t('common:savedPosts')}
          </button>)}
        </div>
        {source.isLoading && !(mode === 'saved' && savedIds.length === 0) ? <p role="status" className="mt-3 text-sm text-gray-500">{t('profile:dashboard.loading', { defaultValue: 'Loading…' })}</p>
          : sortedStories.length === 0 ? <p className="mt-3 text-sm text-gray-500">{mode === 'saved' ? t('profile:dashboard.noSavedStories', { defaultValue: 'Save stories from the community to find them here.' }) : t('profile:dashboard.noStories', { defaultValue: 'Your published stories will appear here.' })}</p>
            : <div className="mt-3 grid grid-cols-3 gap-3">
              {sortedStories.map(story => <button key={story.id} type="button" onClick={() => setSelectedStory(story)} className="min-w-0 text-left">
                <span className="block aspect-square overflow-hidden rounded-xl bg-teal-50">
                  {story.imageNames?.length ? <StoryImages imageNames={story.imageNames} id={story.id} title={story.title} /> : <span className="flex size-full items-center justify-center"><ImageIcon className="size-8 text-primary" /></span>}
                </span><span className="mt-2 line-clamp-2 block text-xs font-medium text-gray-700">{story.title}</span>
              </button>)}
            </div>}
      </section>

      <section className={card} aria-labelledby="profile-groups">
        <div className="flex items-center justify-between gap-3"><h2 id="profile-groups" className="text-lg font-bold text-black">{t('profile:dashboard.myGroups', { defaultValue: 'My groups' })}</h2>
          <Link to="/profile/my-groups" className="text-xs font-semibold text-primary">{viewAll} →</Link></div>
        {groupsQuery.isLoading ? <p role="status" className="mt-3 text-sm text-gray-500">{t('profile:dashboard.loading', { defaultValue: 'Loading…' })}</p>
          : uniqueGroups.length === 0 ? <Link to="/profile/my-groups" className="mt-3 block text-sm text-gray-500">{t('profile:dashboard.noGroups', { defaultValue: 'Join or create a group to connect with others.' })} →</Link>
            : <div className="mt-4 grid grid-cols-3 gap-3">{uniqueGroups.map(group => <GroupPreview key={group.id} group={group} />)}</div>}
      </section>

      <section className={card} aria-labelledby="profile-events">
        <div className="flex items-center justify-between gap-3"><h2 id="profile-events" className="text-lg font-bold text-black">{t('profile:dashboard.myEvents', { defaultValue: 'My events' })}</h2>
          <Link to="/profile/my-events" className="text-xs font-semibold text-primary">{viewAll} →</Link></div>
        {eventQuery.isPending ? <p role="status" className="mt-3 text-sm text-gray-500">{t('profile:dashboard.loading', { defaultValue: 'Loading…' })}</p>
          : eventQuery.isError ? <button type="button" onClick={() => void eventQuery.refetch()} className="mt-3 text-sm text-amber-700">{t('profile:dashboard.eventsFailed', { defaultValue: 'Could not load events. Tap to retry.' })}</button>
            : events.length === 0 ? <Link to="/profile/my-events" className="mt-3 block text-sm text-gray-500">{t('profile:dashboard.noEvents', { defaultValue: 'Events you create or attend will appear here.' })} →</Link>
              : <div className="mt-3 flex gap-3 overflow-x-auto pb-1">{events.map(event => <Link key={event.id} to="/profile/my-events" className="min-w-40 flex-1 rounded-xl border border-gray-100 bg-gray-50 p-3">
                <CalendarDays className="mb-2 size-6 text-primary" /><span className="line-clamp-2 block text-sm font-semibold">{event.title}</span>
                <span className="mt-1 block text-xs text-gray-500">{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(event.eventDateTime))}</span>
                <ArrowRight className="ml-auto mt-2 size-4 text-primary" />
              </Link>)}</div>}
      </section>

      <Dialog open={!!selectedStory} onOpenChange={open => { if (!open) setSelectedStory(null) }}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto rounded-xl p-0 pb-4">
          <DialogTitle className="sr-only">{selectedStory?.title || t('profile:dashboard.myStories', { defaultValue: 'My stories' })}</DialogTitle>
          {selectedStory && <FeedPost story={selectedStory} hideHeader />}
        </DialogContent>
      </Dialog>
    </>
  )
}

function GroupPreview({ group }: { group: Group }) {
  const { data: images } = useImages({ params: { resourceType: 'group', resourceId: group.id, fileName: group.iconFileName || '' }, enabled: !!group.iconFileName })
  return <Link to="/profile/groups/$groupId" params={{ groupId: group.id }} className="flex min-w-0 flex-col items-center gap-2 text-center">
    <span className="relative flex size-16 items-center justify-center overflow-hidden rounded-full bg-teal-50 text-primary"><Users className="size-7" />
      {images?.[0]?.signedUrl && <img src={images[0].signedUrl} alt="" className="absolute inset-0 size-full object-cover" onError={event => { event.currentTarget.style.display = 'none' }} />}
    </span><span className="line-clamp-2 text-xs font-medium text-gray-700">{group.name}</span>
  </Link>
}
