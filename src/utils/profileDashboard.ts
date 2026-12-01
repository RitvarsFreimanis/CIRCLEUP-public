import type { PanelAction } from '@/utils/challengePanel'

interface PersonalTaskRow {
  id: string
  ownerId: string
  taskName: string
  assignedByAdmin?: boolean | null
  createdAt?: string | null
  startDate?: string | null
  endDate?: string | null
}
interface PersonalProgressRow {
  userId: string
  personalTaskId: string
  completed?: boolean | null
  startedAt?: string | null
}

export function personalTaskSummary(
  tasks: PersonalTaskRow[], progress: PersonalProgressRow[], userId: string,
  labels: { personal: string; assigned: string }, now = Date.now(),
): { actions: PanelAction[]; done: number } {
  const ownProgress = new Map(progress.filter(row => row.userId === userId).map(row => [row.personalTaskId, row]))
  const uniqueTasks = new Map(tasks.map(task => [task.id, task]))
  let done = 0
  const actions: PanelAction[] = []
  for (const task of uniqueTasks.values()) {
    if (task.ownerId !== userId && !ownProgress.has(task.id)) continue
    const state = ownProgress.get(task.id)
    if (state?.completed) { done++; continue }
    if (task.startDate && Date.parse(task.startDate) > now) continue
    actions.push({ id: `personal:${task.id}`, kind: 'personal-task', personalTaskId: task.id,
      challengeId: '', challengeTitle: task.assignedByAdmin ? labels.assigned : labels.personal,
      title: task.taskName, createdAt: state?.startedAt || task.createdAt || task.startDate || '', endTime: task.endDate })
  }
  return { actions, done }
}

export function co2Summary(profile: {
  totalCo2Avoided?: number | null
  co2AvoidedFood?: number | null
  co2AvoidedPackaging?: number | null
  co2AvoidedTextile?: number | null
  co2AvoidedElectronics?: number | null
}) {
  const finite = (value?: number | null) => typeof value === 'number' && Number.isFinite(value) ? value : 0
  const domains = [
    { category: 'Food' as const, value: finite(profile.co2AvoidedFood) },
    { category: 'Packaging' as const, value: finite(profile.co2AvoidedPackaging) },
    { category: 'Textile' as const, value: finite(profile.co2AvoidedTextile) },
    { category: 'Electronics' as const, value: finite(profile.co2AvoidedElectronics) },
  ]
  const total = typeof profile.totalCo2Avoided === 'number' && Number.isFinite(profile.totalCo2Avoided)
    ? profile.totalCo2Avoided : domains.reduce((sum, domain) => sum + domain.value, 0)
  return { total, domains }
}

export function formatCo2Savings(kilograms: number, locale?: string): string {
  const magnitude = Math.abs(kilograms)
  const [divisor, unit]: [number, 'kg' | 't' | 'kt'] =
    magnitude >= 1_000_000
      ? [1_000_000, 'kt']
      : magnitude > 999
        ? [1_000, 't']
        : [1, 'kg']
  const fractionDigits = unit === 'kg' ? 0 : 1
  const number = new Intl.NumberFormat(locale, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
    useGrouping: false,
  }).format(kilograms / divisor)

  return `${number}\u00a0${unit}`
}

export function sortSmartBinMetrics<T extends { date: string }>(rows: T[], range: string, now = new Date()): T[] {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const stamp = (label: string) => {
    if (range === 'monthly') {
      const date = Date.parse(`1 ${label}`)
      return Number.isFinite(date) ? date : Number.MAX_SAFE_INTEGER
    }
    const match = label.match(range === 'weekly' ? /^Week of (\d{1,2}) ([A-Za-z]{3})$/ : /^(\d{1,2}) ([A-Za-z]{3})$/)
    if (!match) return Number.MAX_SAFE_INTEGER
    const month = months.indexOf(match[2])
    if (month < 0) return Number.MAX_SAFE_INTEGER
    const date = new Date(now.getFullYear(), month, Number(match[1]))
    // Daily/weekly labels omit the year. Historical December belongs before January.
    if (date.getTime() > now.getTime()) date.setFullYear(date.getFullYear() - 1)
    return date.getTime()
  }
  return [...rows].sort((a, b) => stamp(a.date) - stamp(b.date))
}

export function recentProfileEvents<T extends { id: string; eventDateTime: string }>(events: T[], now = Date.now()): T[] {
  const unique = [...new Map(events.map(event => [event.id, event])).values()]
  const upcoming = unique.filter(event => Date.parse(event.eventDateTime) >= now)
    .sort((a, b) => Date.parse(a.eventDateTime) - Date.parse(b.eventDateTime))
  const past = unique.filter(event => Date.parse(event.eventDateTime) < now)
    .sort((a, b) => Date.parse(b.eventDateTime) - Date.parse(a.eventDateTime))
  return [...upcoming, ...past].slice(0, 3)
}
