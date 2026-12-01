import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react'
import type { HabitWithProgress } from '@/hooks/useHabits'
import type { HabitChallengeLink } from '@/utils/habitOverview'
import { HabitCard } from '@/components/organisms/HabitCard'
import { useHabitHistory } from '@/hooks/useHabitOverview'
import { useExperienceClock } from '@/hooks/useExperienceClock'
import { habitTiming, localDay } from '@/utils/experience'
import { HabitSavingsDialog } from './HabitSavingsPanel'
import { monthDays } from '@/utils/habitOverview'

export function HabitTracker({ habits, userId, challengeId, links = [] }: {
  habits: HabitWithProgress[]
  userId: string
  challengeId?: string
  links?: HabitChallengeLink[]
}) {
  const { t, i18n } = useTranslation('experience')
  const now = useExperienceClock()
  const [savings, setSavings] = useState<{ checkInId: string } | null>(null)
  const [view, setView] = useState<'today' | 'calendar' | 'all'>('today')
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1, 12))
  const [selectedDay, setSelectedDay] = useState(() => localDay(new Date()))
  const days = useMemo(() => monthDays(month), [month])
  const start = new Date(days[0])
  start.setHours(0, 0, 0, 0)
  const end = new Date(days[days.length - 1])
  end.setHours(23, 59, 59, 999)
  const history = useHabitHistory(userId, start, end)
  const habitMap = new Map(habits.map((habit) => [habit.id, habit]))
  const entries = (history.data || [])
    .filter((entry) => habitMap.has(entry.habitId))
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
  const selectedEntries = entries.filter((entry) => localDay(Date.parse(entry.occurredAt)) === selectedDay)
  const availableOn = (day: string) => habits.filter((habit) => {
    const timing = habitTiming(habit, now)
    return localDay(timing.next) === day
  })
  const shown = view === 'all' ? habits : habits.filter((habit) => {
    const timing = habitTiming(habit, now)
    return timing.ready || (timing.last !== undefined && localDay(timing.last) === localDay(now))
  })
  const ready = habits.filter((habit) => habitTiming(habit, now).ready).length
  const locale = i18n.resolvedLanguage || i18n.language
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' })
  const selectedDate = days.find((day) => localDay(day) === selectedDay)
  const selectedLabel = selectedDate
    ? new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(selectedDate)
    : selectedDay

  function moveMonth(offset: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1, 12)
    setMonth(next)
    setSelectedDay(localDay(next))
  }

  return (
    <section className="space-y-4">
      <HabitSavingsDialog input={savings} onClose={() => setSavings(null)} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-[#294e3d]">{t('habits.yourHabits')}</h2>
        <span className="text-sm text-gray-500">{t('habitRefresh.ready', { count: ready })}</span>
      </div>
      <div role="group" aria-label={t('habits.filter')} className="flex gap-2">
        {(['today', 'calendar', 'all'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={view === tab}
            onClick={() => setView(tab)}
            className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold ${view === tab ? 'border-primary bg-primary text-white' : 'border-gray-200 bg-white text-gray-600'}`}
          >
            {tab === 'calendar' ? t('habitRefresh.calendar') : t(`habits.${tab}`)}
          </button>
        ))}
      </div>

      {view === 'calendar' ? (
        <div className="space-y-4 rounded-3xl border border-gray-100 bg-white p-4 md:p-6">
          <div className="flex items-center justify-between">
            <button type="button" aria-label={t('habitRefresh.previousMonth')} onClick={() => moveMonth(-1)} className="flex size-11 items-center justify-center rounded-full hover:bg-gray-50">
              <ChevronLeft aria-hidden="true" className="size-5" />
            </button>
            <h3 aria-live="polite" className="flex items-center gap-2 text-sm font-bold text-[#294e3d]">
              <CalendarDays aria-hidden="true" className="size-4" />
              {new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(month)}
            </h3>
            <button type="button" aria-label={t('habitRefresh.nextMonth')} onClick={() => moveMonth(1)} className="flex size-11 items-center justify-center rounded-full hover:bg-gray-50">
              <ChevronRight aria-hidden="true" className="size-5" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.slice(0, 7).map((day) => (
              <span key={day.getDay()} className="pb-2 text-center text-xs text-gray-500">
                {new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(day)}
              </span>
            ))}
            {days.map((day) => {
              const key = localDay(day)
              const count = entries.filter((entry) => localDay(Date.parse(entry.occurredAt)) === key).length
              const upcoming = availableOn(key).length > 0
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selectedDay === key}
                  aria-label={`${new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(day)}. ${t('habitRefresh.recorded', { count })}`}
                  aria-current={key === localDay(now) ? 'date' : undefined}
                  onClick={() => setSelectedDay(key)}
                  className={`flex min-h-12 flex-col items-center justify-center rounded-xl border text-sm ${selectedDay === key ? 'border-primary bg-primary text-white' : day.getMonth() === month.getMonth() ? 'border-transparent text-gray-800 hover:bg-gray-50' : 'border-transparent text-gray-400'}`}
                >
                  {day.getDate()}
                  <span className="mt-1 flex h-3 items-center gap-1" aria-hidden="true">
                    {count > 0 && <Check className="size-3" />}
                    {upcoming && <Clock3 className="size-3" />}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
            <span className="inline-flex items-center gap-1"><Check className="size-3" />{t('habitRefresh.legendDone')}</span>
            <span className="inline-flex items-center gap-1"><Clock3 className="size-3" />{t('habitRefresh.legendNext')}</span>
          </div>
          <p className="text-xs leading-relaxed text-gray-500">{t('habitRefresh.historyNote')}</p>
          {history.isPending && <p role="status" className="text-sm">{t('loading')}</p>}
          {history.isError && (
            <div role="alert" className="text-sm">
              <p>{t('loadError')}</p>
              <button type="button" onClick={() => void history.refetch()} className="mt-1 font-semibold text-primary">{t('retry')}</button>
            </div>
          )}
          <div className="border-t pt-4">
            <h3 className="text-sm font-bold text-[#294e3d]">{selectedLabel}</h3>
            {!history.isPending && !history.isError && selectedEntries.length === 0 && (
              <p className="mt-3 text-sm text-gray-500">{t('habitRefresh.noRecords')}</p>
            )}
            <ul className="mt-3 divide-y divide-gray-100">
              {selectedEntries.map((entry) => (
                <li key={entry.id} className="flex items-center gap-3 py-3 text-sm">
                  <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />
                  <span className="flex-1">{habitMap.get(entry.habitId)?.title}</span>
                  <button type="button" onClick={() => setSavings({ checkInId: entry.id })} className="min-h-11 rounded-xl px-3 py-2 text-xs font-semibold text-primary underline">{t(entry.savingsStatus && entry.savingsStatus !== 'UNREPORTED' ? 'habitSavings.review' : 'habitSavings.record')}</button>
                  <time dateTime={entry.occurredAt} className="text-xs text-gray-500">{time.format(Date.parse(entry.occurredAt))}</time>
                </li>
              ))}
              {availableOn(selectedDay).map((habit) => (
                <li key={`next:${habit.id}`} className="flex items-center gap-3 py-3 text-sm">
                  <Clock3 aria-hidden="true" className="size-4 shrink-0 text-primary" />
                  <span className="flex-1">{habit.title}</span>
                  <span className="text-xs text-gray-500">{t('habitRefresh.legendNext')}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          {shown.map((habit) => (
            <HabitCard
              key={habit.id}
              habit={habit}
              userId={userId}
              challengeId={challengeId}
              links={links.filter((link) => link.kind !== 'habit' && link.habitId === habit.id)}
            />
          ))}
          {shown.length === 0 && (
            <div className="rounded-3xl border border-dashed border-gray-200 p-6 text-center text-sm text-gray-600">
              {t('habits.emptyDayBody')}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
