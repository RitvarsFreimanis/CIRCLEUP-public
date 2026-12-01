import { safeJsonParse } from '../functions/progress-challenge/utils'
export function publicReport(item: any) {
  return {
    id: item.id,
    habitId: item.habitId,
    occurredAt: item.occurredAt,
    entries: safeJsonParse<any[]>(item.savingsEntries, []).map((entry) => ({
      ...entry,
      domain: entry.domain || item.savingsDomain,
    })),
    status: item.savingsStatus || 'UNREPORTED',
    domain: item.savingsDomain || '',
    version: item.savingsVersion || 0,
  }
}
