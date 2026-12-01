import { useQuery } from '@tanstack/react-query'
import type { Schema } from '@/amplify/data/resource'
import { amplifyClient } from '@/utils/amplifyClient'
import { AMPLIFY_LIST_LIMIT } from '@/constants/amplify'
import { BADGE_DEFINITIONS } from '@/constants/badges'
import { useAppContext } from '@/hooks/useAppContext'

export type Badge = {
  code: string
  name: string
  description: string
  familyName: string
  earned: boolean
  dateEarned?: string
  image: string
}

export type UserBadge = Schema['UserBadges']['type'] & {
  name: string
  description: string
  familyName: string
}

export function useUserBadges(userId: string) {
  return useQuery({
    queryKey: ['user-badges', userId],
    queryFn: async () => {
      const { data, errors } = await amplifyClient.models.UserBadges.list({
        filter: { userId: { eq: userId } },
        limit: AMPLIFY_LIST_LIMIT,
      })
      if (errors) throw new Error(errors[0].message)

      return data.map((badge) => {
        const definition = BADGE_DEFINITIONS.find((d) =>
          d.tiers.some((t) => t.tierCode === badge.badgeCode),
        )
        const tier = definition?.tiers.find(
          (t) => t.tierCode === badge.badgeCode,
        )
        return {
          ...badge,
          name: tier?.tierName || 'Unknown Badge',
          description: tier?.description || '',
          familyName: definition?.familyName || '',
        } as UserBadge
      })
    },
    staleTime: 60 * 1000,
    enabled: !!userId,
  })
}

export function useAllBadgesForUser(userId: string) {
  const { data: earnedBadges } = useUserBadges(userId)

  const allBadges = BADGE_DEFINITIONS.flatMap((def) =>
    def.tiers.map((tier) => {
      const earned = earnedBadges?.some((b) => b.badgeCode === tier.tierCode)
      const earnedBadge = earnedBadges?.find(
        (b) => b.badgeCode === tier.tierCode,
      )
      return {
        code: tier.tierCode,
        name: tier.tierName,
        description: tier.description,
        familyName: def.familyName,
        earned: earned || false,
        dateEarned: earnedBadge?.dateEarned || undefined,
        image: tier.image,
      } as Badge
    }),
  )

  return { data: allBadges }
}

export function useAllBadges() {
  const context = useAppContext()
  const { data: earnedBadges } = useUserBadges(context.userId)

  const allBadges = BADGE_DEFINITIONS.flatMap((def) =>
    def.tiers.map((tier) => {
      const earned = earnedBadges?.some((b) => b.badgeCode === tier.tierCode)
      const earnedBadge = earnedBadges?.find(
        (b) => b.badgeCode === tier.tierCode,
      )
      return {
        code: tier.tierCode,
        name: tier.tierName,
        description: tier.description,
        familyName: def.familyName,
        earned: earned || false,
        dateEarned: earnedBadge?.dateEarned || undefined,
        image: tier.image,
      } as Badge
    }),
  )

  return { data: allBadges }
}
