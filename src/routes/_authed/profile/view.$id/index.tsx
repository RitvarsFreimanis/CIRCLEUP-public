import { createFileRoute, useMatches } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Schema } from 'amplify/data/resource'
import type { Badge } from '@/hooks/useBadges'

import ElectronicsIcon from '@/assets/icons/electronics.svg?react'
import FoodIcon from '@/assets/icons/food.svg?react'
import MedalIcon from '@/assets/icons/medal.svg?react'
import PackagingIcon from '@/assets/icons/packaging.svg?react'
import TextileIcon from '@/assets/icons/textile.svg?react'

import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/atoms/Dialog'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { FeedPost } from '@/components/organisms/FeedPost'
import { StoryMoreDialog } from '@/components/organisms/StoryMoreDialog'
import { useAllBadgesForUser } from '@/hooks/useBadges'
import { useStories } from '@/hooks/useStories'
import { useUserProfile } from '@/hooks/useUserProfile'

type Story = Schema['Story']['type']

type JourneyItem =
  | {
    type: 'story'
    id: string
    createdAt: string
    story: Story
  }
  | {
    type: 'badge'
    id: string
    createdAt: string
    badge: Badge
  }

export const Route = createFileRoute('/_authed/profile/view/$id/')({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['profile', 'common', 'challenges'])
  const { id } = Route.useParams()
  const matches = useMatches()
  const context = matches[0].context

  const profileUserId = id === '0' ? context.userId : id

  const [selectedStory, setSelectedStory] = useState<Story | null>(null)
  const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null)
  const [badgeDialogOpen, setBadgeDialogOpen] = useState(false)
  const [badgesOverviewOpen, setBadgesOverviewOpen] = useState(false)

  const { data: userProfiles = [] } = useUserProfile({
    filter: { id: profileUserId },
  })

  const userProfile = userProfiles?.[0]

  const { data: badges = [] } = useAllBadgesForUser(profileUserId)

  const { data: stories = [], isLoading: storiesLoading } = useStories({
    filter: {
      owner: profileUserId,
    },
  })

  const earnedBadges = badges.filter((badge) => badge.earned)
  const earnedCount = earnedBadges.length
  const totalBadges = badges.length || 0

  const journeyItems = useMemo<Array<JourneyItem>>(() => {
    const storyItems: Array<JourneyItem> = stories.map((story) => ({
      type: 'story',
      id: `story-${story.id}`,
      createdAt: story.createdAt,
      story,
    }))

    const badgeItems: Array<JourneyItem> = earnedBadges
      .filter((badge) => badge.dateEarned)
      .map((badge) => ({
        type: 'badge',
        id: `badge-${badge.code}`,
        createdAt: badge.dateEarned!,
        badge,
      }))

    return [...storyItems, ...badgeItems].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
  }, [stories, earnedBadges])

  const openBadgeDetails = (badge: Badge) => {
    setSelectedBadge(badge)
    setBadgeDialogOpen(true)
  }

  return (
    <div className="flex flex-col gap-6 w-full px-4 md:px-12 bg-white pt-6 pb-8">
      <StoryMoreDialog
        selectedStory={selectedStory}
        setSelectedStory={setSelectedStory}
      />

      <BadgesOverviewModal
        badges={earnedBadges}
        open={badgesOverviewOpen}
        onOpenChange={setBadgesOverviewOpen}
        onSelectBadge={(badge) => {
          setSelectedBadge(badge)
          setBadgeDialogOpen(true)
        }}
      />

      <BadgeModal
        badge={selectedBadge}
        open={badgeDialogOpen}
        onOpenChange={setBadgeDialogOpen}
      />



      <JourneyStats
        userProfile={userProfile}
        earnedCount={earnedCount}
        totalBadges={totalBadges}
        onBadgesClick={() => {
          setBadgesOverviewOpen(true)
        }}
      />

      <section className="flex flex-col gap-4">
        <div>
          <Text variant="h4" mobileVariant="h3" className="text-black!">
            {t('profile:journey')}
          </Text>
          <Text variant="small" className="text-gray-500">
            {t('profile:journeyDescription')}
          </Text>
        </div>

        {storiesLoading ? (
          <div className="flex justify-center py-8">
            <LoadingSpinner />
          </div>
        ) : journeyItems.length > 0 ? (
          <div className="flex flex-col gap-5">
            {journeyItems.map((item) =>
              item.type === 'story' ? (
                <JourneyStoryItem
                  key={item.id}
                  item={item}
                  setSelectedStory={setSelectedStory}
                />
              ) : (
                <JourneyBadgeItem
                  key={item.id}
                  item={item}
                  onClick={() => openBadgeDetails(item.badge)}
                />
              ),
            )}
          </div>
        ) : (
          <div className="rounded-2xl border bg-white p-6 text-center">
            <Text variant="small" className="text-gray-500">
              {t('profile:noJourneyItemsYet')}
            </Text>
          </div>
        )}
      </section>
    </div>
  )
}

function JourneyStats({
  userProfile,
  earnedCount,
  totalBadges,
  onBadgesClick,
}: {
  userProfile?: Schema['UserProfile']['type']
  earnedCount: number
  totalBadges: number
  onBadgesClick: () => void
}) {
  const { t } = useTranslation(['profile'])

  const co2Food = Math.round(userProfile?.co2AvoidedFood || 0)
  const co2Packaging = Math.round(userProfile?.co2AvoidedPackaging || 0)
  const co2Textile = Math.round(userProfile?.co2AvoidedTextile || 0)
  const co2Electronics = Math.round(userProfile?.co2AvoidedElectronics || 0)

  return (
    <div className="col-span-2 rounded-2xl border bg-white p-5"> <Text variant="h4" className="text-secondary! mb-1"> CO₂ </Text> <Text variant="small" className="text-gray-500 mb-4"> {t('profile:totalCo2Reduced')} (kg) </Text>
      <div className="grid grid-cols-2 gap-2">

        <CategoryStatCard
          icon={<ElectronicsIcon className="size-6" />}
          value={co2Electronics}
          label={t('common:electronics')}
        />

        <CategoryStatCard
          icon={<FoodIcon className="size-6" />}
          value={co2Food}
          label={t('common:food')}
        />

        <CategoryStatCard
          icon={<TextileIcon className="size-6" />}
          value={co2Textile}
          label={t('common:textile')}
        />

        <CategoryStatCard
          icon={<PackagingIcon className="size-6" />}
          value={co2Packaging}
          label={t('common:packaging')}
        />
      </div>
    </div>

  )
}

function StatPill({
  icon,
  value,
}: {
  icon: React.ReactNode
  value: number
}) {
  return (
    <div className="rounded-2xl border bg-white p-4 flex flex-col items-center justify-center min-h-[110px]">
      <div className="mb-3">
        {icon}
      </div>

      <Text className="text-[24px] leading-none font-bold! text-black!">
        {value}
      </Text>
    </div>
  )
}

function CategoryStatCard({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode
  value: number
  label: string
}) {
  return (
    <div className="rounded-2xl border bg-white p-4 flex flex-col items-center justify-center text-center min-h-[120px]">
      <div className="mb-3">
        {icon}
      </div>

      <Text className="text-[24px] leading-none font-bold! text-black!">
        {value}
      </Text>

      <Text
        variant="small"
        className="text-gray-500 mt-2"
      >
        {label}
      </Text>
    </div>
  )
}

function JourneyStoryItem({
  item,
  setSelectedStory,
}: {
  item: Extract<JourneyItem, { type: 'story' }>
  setSelectedStory: (story: Story | null) => void
}) {
  const { t } = useTranslation(['profile'])

  return (
    <div className="flex flex-col gap-2">
      <Text variant="small" className="text-gray-500 px-1">
        {t('profile:sharedStory')} ·{' '}
        {new Date(item.createdAt).toLocaleDateString('en-GB')}
      </Text>

      <FeedPost story={item.story} setSelectedStory={setSelectedStory} />
    </div>
  )
}

function JourneyBadgeItem({
  item,
  onClick,
}: {
  item: Extract<JourneyItem, { type: 'badge' }>
  onClick: () => void
}) {
  const { t } = useTranslation(['profile'])

  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl border bg-white p-4 text-left flex items-center gap-4"
    >
      <div className="size-16 rounded-full overflow-hidden bg-gray-200 shrink-0">
        <img
          src={item.badge.image}
          alt={t(`profile:${item.badge.name}`)}
          className="size-full object-cover"
        />
      </div>

      <div className="flex flex-col gap-1 min-w-0">
        <Text variant="small" className="text-gray-500">
          {t('profile:earnedBadge')} ·{' '}
          {new Date(item.createdAt).toLocaleDateString('en-GB')}
        </Text>

        <Text variant="ui-label" className="text-black! line-clamp-2">
          {t(`profile:${item.badge.name}`)}
        </Text>

        <Text variant="small" className="text-gray-500 line-clamp-2">
          {t(`profile:${item.badge.familyName}`)}
        </Text>
      </div>
    </button>
  )
}
function BadgesOverviewModal({
  badges,
  open,
  onOpenChange,
  onSelectBadge,
}: {
  badges: Badge[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelectBadge: (badge: Badge) => void
}) {
  const { t } = useTranslation(['profile'])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[720px] max-h-[85vh] overflow-y-auto">
        <div className="flex flex-col gap-5">
          <div>
            <DialogTitle>
              {t('profile:badges')}
            </DialogTitle>

            <Text variant="small" className="text-gray-500">
              {badges.length} {t('profile:badgesEarned')}
            </Text>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {badges.map((badge) => (
              <button
                key={badge.code}
                type="button"
                onClick={() => onSelectBadge(badge)}
                className="rounded-2xl border bg-white p-4 flex flex-col items-center gap-3 transition hover:shadow-md"
              >
                <div className="size-20 rounded-full overflow-hidden bg-gray-100">
                  <img
                    src={badge.image}
                    alt={t(`profile:${badge.name}`)}
                    className="size-full object-cover"
                  />
                </div>

                <div className="text-center">
                  <Text
                    variant="small"
                    className="text-black! font-medium! line-clamp-2"
                  >
                    {t(`profile:${badge.name}`)}
                  </Text>
                </div>
              </button>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function BadgeModal({
  badge,
  open,
  onOpenChange,
}: {
  badge: Badge | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation(['common', 'profile'])



  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="p-6 flex flex-col gap-4 items-center"
        aria-describedby={undefined}
      >
        <DialogTitle className="sr-only">
          {badge ? t(`profile:${badge.name}`) : t('profile:badges')}
        </DialogTitle>

        <div className="relative size-40 rounded-full overflow-hidden bg-gray-200">
          {badge && (
            <img
              src={badge.image}
              className="w-full h-full object-cover"
              alt={t(`profile:${badge.name}`)}
            />
          )}
        </div>

        <Text className="text-black! font-medium! text-center">
          {badge && t(`profile:${badge.name}`)}
        </Text>

        <Text variant="small" className="text-gray-500 text-center">
          {badge && t(`profile:${badge.familyName}`)}
        </Text>

        <Text className="text-center">
          {badge && t(`profile:${badge.description}`)}
        </Text>

        {badge?.dateEarned && (
          <Text variant="small" className="text-gray-500">
            {t('common:earned')}{' '}
            {new Date(badge.dateEarned).toLocaleDateString('en-GB')}
          </Text>
        )}
      </DialogContent>
    </Dialog>
  )
}