import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Badge } from '@/hooks/useBadges'

import { Text } from '@/components/atoms/Text'
import { Dialog, DialogContent } from '@/components/atoms/Dialog'
import { ClearBg } from '@/components/organisms/ClearBg'
import { Header } from '@/components/organisms/Header'
import { useAllBadges } from '@/hooks/useBadges'

export const Route = createFileRoute('/_authed/profile/badges')({
  component: RouteComponent,
})

const getTierNumber = (code: string) => {
  const match = code.match(/_T(\d+)$/)
  return match ? match[1] : null
}

interface BadgeCardProps {
  badge: Badge
  onClick: () => void
}

const BadgeCard = ({ badge, onClick }: BadgeCardProps) => {
  const { t } = useTranslation(['profile'])
  const tierNumber = getTierNumber(badge.code)

  return (
    <button
      onClick={onClick}
      className={`shadow-5 rounded-2xl p-5 w-full flex flex-col items-center gap-4 cursor-pointer transition-all ${
        badge.earned ? 'hover:shadow-lg' : 'hover:opacity-80'
      }`}
    >
      <div className="relative size-24 rounded-full overflow-hidden">
        <img
          src={badge.image}
          className={`w-full bg-grey h-full object-cover ${!badge.earned && 'opacity-30 grayscale'}`}
        />
      </div>
      <Text
        className={`font-medium! text-center ${badge.earned ? 'text-black!' : 'text-gray-600!'}`}
      >
        {t(`profile:${badge.name}`)}
      </Text>
      <Text
        variant="small"
        className={`text-center ${badge.earned ? 'text-gray-500' : 'text-gray-400'}`}
      >
        {t(`profile:${badge.familyName}`) + ' ' + tierNumber}
      </Text>
    </button>
  )
}

interface BadgeModalProps {
  badge: Badge | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

const BadgeModal = ({ badge, open, onOpenChange }: BadgeModalProps) => {
  const { t } = useTranslation(['common', 'profile'])
  const tierNumber = badge ? getTierNumber(badge.code) : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-6 flex flex-col gap-4 items-center">
        <div className="relative size-48 rounded-full overflow-hidden">
          {badge && (
            <img
              src={badge.image}
              className={`w-full h-full bg-grey object-cover ${!badge.earned && 'opacity-30 grayscale'}`}
            />
          )}
        </div>
        <Text className="text-black! font-medium! text-center">
          {badge && t(`profile:${badge.name}`)}
        </Text>
        <Text variant="small" className="text-gray-500 text-center">
          {badge && t(`profile:${badge.familyName}`) + ' ' + tierNumber}
        </Text>
        <Text className="text-center">
          {badge && t(`profile:${badge.description}`)}
        </Text>
        {badge?.earned && badge.dateEarned && (
          <Text variant="small" className="text-gray-500">
            {t('common:earned')}{' '}
            {new Date(badge.dateEarned).toLocaleDateString('en-GB')}
          </Text>
        )}
      </DialogContent>
    </Dialog>
  )
}

function RouteComponent() {
  const { t } = useTranslation(['profile', 'common'])
  const { data: badges } = useAllBadges()
  const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null)
  const [detailsOpened, setDetailsOpened] = useState(false)

  const sortedBadges = badges.sort(
    (a, b) => Number(b.earned) - Number(a.earned),
  )
  const earnedBadges = badges.filter((b) => b.earned)
  const totalBadges = badges.length || 21
  const earnedCount = earnedBadges.length

  const openBadgeDetails = (badge: Badge) => {
    setSelectedBadge(badge)
    setDetailsOpened(true)
  }

  return (
    <div className="relative flex flex-col pb-8 md:pb-16">
      <ClearBg />
      <Header
        title={t('profile:badges')}
        arrowPositon="left"
        arrowTo="/profile/view/0"
      />
      <div className="flex flex-col gap-6 p-4 md:p-12">
        <div className="flex gap-3 items-baseline">
          <Text variant="h4" mobileVariant="h3" className="text-black!">
            {t('profile:badges')}
          </Text>
          <div>
            <Text as="span" className="text-primary! ml-3">
              {earnedCount}
            </Text>
            <Text as="span">/{totalBadges}</Text>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {sortedBadges.map((badge) => (
            <BadgeCard
              key={badge.code}
              badge={badge}
              onClick={() => openBadgeDetails(badge)}
            />
          ))}
        </div>
      </div>

      <BadgeModal
        badge={selectedBadge}
        open={detailsOpened}
        onOpenChange={setDetailsOpened}
      />
    </div>
  )
}
