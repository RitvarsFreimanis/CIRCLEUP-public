import i18n from 'i18next'
import { toast } from 'sonner'

import { BADGE_DEFINITIONS } from '@/constants/badges'
import {
  BADGES_EARNED_EVENT,
  normalizeBadgeCodes,
} from '@/utils/badgeCelebrations'
import type { BadgeCelebrationsEventDetail } from '@/utils/badgeCelebrations'

const badgeTierMap = Object.fromEntries(
  BADGE_DEFINITIONS.flatMap((family) =>
    family.tiers.map((tier) => [tier.tierCode, tier.tierName]),
  ),
)

// Keep the existing function name so current callers need no changes.
export function showBadgeToasts(newBadges: unknown) {
  const codes = normalizeBadgeCodes(newBadges)
  if (codes.length === 0) return

  if (typeof window !== 'undefined') {
    const event = new CustomEvent<BadgeCelebrationsEventDetail>(BADGES_EARNED_EVENT, {
      detail: { codes },
      cancelable: true,
    })
    // The global popup listener prevents the default toast and refreshes
    // the signed-in user's saved awards before showing congratulations.
    if (!window.dispatchEvent(event)) return
  }

  // Preserve the existing toast wherever the popup listener is not mounted.
  for (const code of codes) {
    const nameKey = badgeTierMap[code]
    const name = nameKey ? i18n.t(nameKey, { ns: 'profile' }) : code
    toast.success(i18n.t('newBadgeEarned', { ns: 'profile' }), {
      description: name,
    })
  }
}
