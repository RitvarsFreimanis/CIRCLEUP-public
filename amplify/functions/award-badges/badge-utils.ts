import type { Schema } from '../../data/resource'
import type { BadgeTier } from './badge-definitions'

export function getQualifiedTiers(
  tiers: Array<BadgeTier>,
  currentValue: number,
): Array<string> {
  return tiers
    .filter((tier) => {
      const req = tier.requirement
      if (typeof req === 'number') {
        return currentValue >= req
      }
      return false
    })
    .map((tier) => tier.tierCode)
}

export function deduplicateBadges(
  newBadgeCodes: Array<string>,
  existingBadges: Array<Schema['UserBadges']['type']>,
): Array<string> {
  const existingCodes = new Set(existingBadges.map((b) => b.badgeCode))
  return newBadgeCodes.filter((code) => !existingCodes.has(code))
}

export function groupBadgesByFamily(
  badges: Array<Schema['UserBadges']['type']>,
): Set<string> {
  const families = new Set<string>()
  for (const badge of badges) {
    const familyCode = badge.badgeCode.split('_')[0]
    if (familyCode === 'AW1' || familyCode === 'AW2') {
      families.add('AWARENESS')
    } else if (familyCode === 'DS') {
      families.add('DAILY_STRIKE')
    } else if (familyCode === 'SB') {
      families.add('SKILL_BUILDING')
    } else if (familyCode === 'COM') {
      families.add('COMMUNITY')
    } else if (familyCode === 'ST') {
      families.add('STORYTELLING')
    }
  }
  return families
}
