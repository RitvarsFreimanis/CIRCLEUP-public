import { reportProtection } from './report-protection'
import { safeJsonParse } from '../functions/progress-challenge/utils'
import { commitImpact, impactDb } from './impact-store'
import { publicReport } from './habit-savings'

export async function saveCheckInReport(
  db: typeof impactDb,
  input: {
    userId: string
    checkInId: string
    domain: string
    status: string
    entries: any[]
    expectedVersion: number
    tables: { events: string; progress: string; profile: string; links: string }
  },
) {
  const { tables, userId, entries } = input
  const report = await commitImpact({
    db,
    sourceTable: tables.events,
    sourceKey: { id: input.checkInId },
    profileTable: tables.profile,
    userId,
    prepare: async (source) => {
      if (source.userId !== userId) throw new Error('Check-in not found')
      const same =
        source.savingsStatus === input.status &&
        source.savingsDomain === input.domain &&
        JSON.stringify(safeJsonParse(source.savingsEntries, [])) ===
          JSON.stringify(entries)
      const checks: any[] = []
      if ((source.savingsVersion || 0) !== input.expectedVersion && !same)
        throw new Error(
          'This report changed in another window. Refresh before editing.',
        )
      const protection = await reportProtection(source, tables, db)
      if (protection.locked)
        throw new Error(
          'This report belongs to a completed challenge and is locked',
        )
      checks.push(...protection.checks)
      const now = new Date().toISOString()
      return {
        patch: {
          savingsEntries: entries,
          savingsStatus: input.status,
          savingsDomain: input.domain,
          savingsVersion: same
            ? source.savingsVersion || 0
            : (source.savingsVersion || 0) + 1,
          savingsUpdatedAt: now,
          updatedAt: now,
        },
        watched: ['updatedAt', 'savingsVersion', 'savingsChallengeIds'],
        checks,
        oldEntries: source.savingsEntries,
        oldDomain: source.savingsDomain,
        entries,
        domain: input.domain,
      }
    },
  })
  return publicReport(report)
}
