export interface HabitCheckInEntry {
  id: string
  userId: string
  habitId: string
  savingsStatus?: string | null
  occurredAt: string
}

export interface HabitChallengeLink {
  id: string
  title: string
  habitId?: string | null
  kind?: 'habit' | 'challenge'
  active: boolean
  requiredOccurrences?: number
  completedOccurrences?: number
  entries: Array<{
    id: string
    product: string
    amount: number
    co2: number
    reportId?: string
    occurredAt?: string
  }>
  tasks: Array<{ key: string; title: string; completed: boolean }>
}

export function monthDays(month: Date): Date[] {
  const start = new Date(month.getFullYear(), month.getMonth(), 1, 12)
  start.setDate(1 - ((start.getDay() + 6) % 7))
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start)
    day.setDate(day.getDate() + index)
    return day
  })
}

export function savingsEntries(value: unknown): HabitChallengeLink['entries'] {
  let entries = value
  if (typeof entries === 'string') {
    try {
      entries = JSON.parse(entries)
    } catch {
      return []
    }
  }
  if (!Array.isArray(entries)) return []
  return entries
    .filter(
      (entry) =>
        entry &&
        typeof entry.id === 'string' &&
        typeof entry.waste_type === 'string' &&
        typeof entry.amount === 'number' &&
        Number.isFinite(entry.amount) &&
        typeof entry.co2 === 'number' &&
        Number.isFinite(entry.co2),
    )
    .map((entry) => ({
      id: entry.id,
      product: entry.waste_type,
      amount: entry.amount,
      co2: entry.co2,
    }))
}

export function uniqueImpact(links: HabitChallengeLink[]): number {
  const counted = new Set<string>()
  let total = 0
  for (const link of links)
    for (const entry of link.entries) {
      const key = JSON.stringify([
        entry.reportId ? 'report' : 'challenge',
        entry.reportId || link.id,
        entry.id,
      ])
      if (!counted.has(key)) {
        counted.add(key)
        total += entry.co2
      }
    }
  return total
}
