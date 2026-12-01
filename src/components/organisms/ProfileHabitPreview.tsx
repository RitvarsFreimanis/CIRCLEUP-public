import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, ChevronRight, Clock3, Sprout } from 'lucide-react'
import { useAllUserHabits } from '@/hooks/useHabits'
import { useExperienceClock } from '@/hooks/useExperienceClock'
import { habitTiming } from '@/utils/experience'

export function ProfileHabitPreview({ userId, country }: {
  userId: string
  country: string
}) {
  const { t, i18n } = useTranslation('profileHabits')
  const query = useAllUserHabits(userId, country)
  const now = useExperienceClock()
  const habits = (query.data || [])
    .filter(habit => !!habit.progress)
    .map(habit => ({ habit, timing: habitTiming(habit, now) }))
    .sort((a, b) => a.timing.next - b.timing.next || a.habit.title.localeCompare(b.habit.title))
  const readyCount = habits.filter(item => item.timing.ready).length
  const waitingForData = !query.data && query.isPending
  const formatTime = (value: number) => new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, {
    weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  }).format(value)

  return <section className="rounded-2xl bg-white p-4 shadow-sm md:p-6" aria-labelledby="profile-habits-heading">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="profile-habits-heading" className="text-lg font-bold text-black">{t('title')}</h2>
      <Link to="/resources/habits" className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
        {t('viewAll')}<ArrowRight aria-hidden="true" className="size-3.5" />
      </Link>
    </div>
    {waitingForData && <p role="status" className="mt-4 text-sm text-gray-500">{t('loading')}</p>}
    {query.isError && <div role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
      <p>{t('loadError')}</p>
      <button type="button" onClick={() => void query.refetch()} className="mt-1 font-semibold underline underline-offset-2">{t('retry')}</button>
    </div>}
    {query.data && habits.length > 0 && <>
      <div className="mb-2 mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-gray-700">{t('comingUp')}</p>
        {readyCount > 0 && <span className="rounded-full bg-[#eff5d9] px-2.5 py-1 text-xs font-semibold text-[#40602f]">{t('readyCount', { count: readyCount })}</span>}
      </div>
      <ul className="divide-y divide-gray-100">
        {habits.slice(0, 3).map(({ habit, timing }) => <li key={habit.id}>
          <Link to="/resources/habits" className="flex min-h-16 items-center gap-3 rounded-xl px-2 py-3 hover:bg-gray-50">
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${timing.ready ? 'bg-[#eff5d9] text-[#54733d]' : 'bg-gray-50 text-gray-500'}`}>
              {timing.ready ? <Check aria-hidden="true" className="size-5" /> : <Clock3 aria-hidden="true" className="size-5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-gray-900">{habit.title}</span>
              <span className={`mt-1 block text-xs ${timing.ready ? 'text-[#54733d]' : 'text-gray-500'}`}>{timing.ready ? t('readyNow') : t('nextAt', { time: formatTime(timing.next) })}</span>
            </span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-gray-400" />
          </Link>
        </li>)}
      </ul>
      <p className="mt-3 text-xs leading-relaxed text-gray-500">{t('openHint')}</p>
    </>}
    {query.data && !query.isError && habits.length === 0 && <div className="mt-4 rounded-2xl bg-[#f5f8ed] p-4">
      <Sprout aria-hidden="true" className="mb-2 size-7 text-[#6a804a]" />
      <p className="text-sm leading-relaxed text-gray-600">{t('empty')}</p>
      <Link to="/resources/habits" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-primary">{t('chooseHabit')}<ArrowRight aria-hidden="true" className="size-4" /></Link>
    </div>}
  </section>
}
