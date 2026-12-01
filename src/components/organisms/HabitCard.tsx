import { Text } from '@/components/atoms/Text'
import { Link, useRouter } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Check,
  ChevronDown,
  Clock3,
  Flame,
  Settings2,
  Sprout,
} from 'lucide-react'
import { toast } from 'sonner'
import type { HabitWithProgress } from '@/hooks/useHabits'
import type { HabitChallengeLink } from '@/utils/habitOverview'
import { useCheckInHabit, useUpdateHabitInterval } from '@/hooks/useHabits'
import { useExperienceClock } from '@/hooks/useExperienceClock'
import { HabitSavingsDialog } from './HabitSavingsPanel'
import { habitTiming, richText } from '@/utils/experience'

interface HabitCardProps {
  habit: HabitWithProgress
  userId: string
  challengeId?: string
  links?: HabitChallengeLink[]
}
// Keep the existing interval values and server-side eligibility rules.
const frequencies = [
  { key: 'multiple', seconds: 3 * 60 * 60 },
  { key: 'daily', seconds: 16 * 60 * 60 },
  { key: 'weekly', seconds: 5 * 24 * 60 * 60 },
  { key: 'flexible', seconds: 60 },
]
export function HabitCard({ habit, userId, links = [] }: HabitCardProps) {
  const { t, i18n } = useTranslation(['experience', 'resources'])
  const now = useExperienceClock()
  const router = useRouter()
  const [savings, setSavings] = useState<{
    checkInId?: string
    habitId?: string
  } | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [celebrated, setCelebrated] = useState(false)
  const requestId = useRef<string | null>(null)
  const checkIn = useCheckInHabit()
  const update = useUpdateHabitInterval()
  const timing = habitTiming(habit, now)
  const total = habit.progress?.totalCompletions || 0
  const streak = habit.progress?.currentStreak || 0
  const dateTime = (value: number) =>
    new Intl.DateTimeFormat(i18n.language, {
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(value)
  const next = dateTime(timing.next)
  const handleCheckIn = async () => {
    if (!timing.ready || checkIn.isPending) return
    try {
      requestId.current ||= crypto.randomUUID()
      const result = await checkIn.mutateAsync({
        habitId: habit.id,
        userId,
        requestId: requestId.current,
      })
      requestId.current = null
      setCelebrated(true)
      if (result.checkInId) setSavings({ checkInId: result.checkInId })
      void router.invalidate()
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : t('resources:habitCheckInFailed'),
      )
    }
  }
  const changeFrequency = async (seconds: number) => {
    if (update.isPending || seconds === timing.interval) return
    try {
      await update.mutateAsync({
        userId,
        habitId: habit.id,
        customSecondsBetweenCheckIn: seconds,
      })
      toast.success(t('resources:intervalUpdated'))
      void router.invalidate()
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : t('resources:intervalUpdateFailed'),
      )
    }
  }
  return (
    <article
      className={`overflow-hidden rounded-3xl border bg-white shadow-sm ${timing.ready ? 'border-[#d6e5b4]' : 'border-gray-100'}`}
    >
      <div className="p-5 md:p-6">
        <div className="flex items-start gap-3">
          <span
            className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${timing.ready ? 'bg-[#eff5d9] text-[#54733d]' : 'bg-gray-50 text-gray-400'}`}
          >
            <Sprout className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold leading-snug text-[#293e30]">
              {habit.title}
            </h3>
            <p className="mt-1 text-xs text-gray-500">
              {timing.ready
                ? t('experience:habits.ready')
                : t('experience:habits.next', { time: next })}
            </p>
          </div>
          <button
            type="button"
            aria-label={t('experience:habits.settings')}
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen(!settingsOpen)}
            className="rounded-full p-2 text-gray-400 hover:bg-gray-50"
          >
            <Settings2 className="size-4" />
          </button>
        </div>
        {habit.description && (
          <p className="mt-3 text-sm leading-relaxed text-gray-500">
            {richText(habit.description)}
          </p>
        )}
        {links.length > 0 && (
          <div className="mt-3">
            <p className="text-xs font-semibold text-gray-500">
              {t('experience:habitRefresh.linkedChallenges')}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {links
                .filter((link) => link.title)
                .map((link) => (
                  <Link
                    key={link.id}
                    to="/challenges/$id/dashboard/impact"
                    params={{ id: link.id }}
                    className="rounded-full bg-teal-50 px-3 py-1.5 text-xs font-semibold text-primary"
                  >
                    <Text
                      as="span"
                      variant="small"
                      className="block font-semibold text-primary"
                    >
                      {link.title ||
                        t('experience:habitRefresh.unavailableChallenge')}
                    </Text>
                    {typeof link.requiredOccurrences === 'number' && (
                      <Text
                        as="span"
                        variant="small"
                        className="mt-1 block text-xs text-primary"
                      >
                        {t('experience:habitSlots.progress', {
                          done: link.completedOccurrences ?? 0,
                          total: link.requiredOccurrences,
                        })}
                      </Text>
                    )}
                  </Link>
                ))}
            </div>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-gray-500">
          <span className="inline-flex items-center gap-1.5">
            <Check className="size-3.5 text-primary" />
            {t('experience:habits.total', { count: total })}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Flame className="size-3.5 text-amber-500" />
            {t('experience:habits.streak', { count: streak })}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void handleCheckIn()}
          disabled={!timing.ready || checkIn.isPending}
          className={`mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold transition-colors disabled:cursor-default ${timing.ready ? 'bg-[#294e3d] text-white hover:bg-[#1e3f2f] disabled:opacity-60' : 'bg-[#f4f6f0] text-[#6e7d63]'}`}
        >
          {timing.ready ? (
            <Check className="size-4" />
          ) : (
            <Clock3 className="size-4" />
          )}
          {checkIn.isPending
            ? t('experience:habits.saving')
            : timing.ready
              ? t('experience:habits.checkIn')
              : t('experience:habits.next', { time: next })}
        </button>
        {total > 0 && (
          <button
            type="button"
            onClick={() => setSavings({ habitId: habit.id })}
            className="mt-3 min-h-11 w-full rounded-xl border border-teal-100 px-3 py-2 text-sm font-semibold text-primary"
          >
            {t('experience:habitSavings.latest')}
          </button>
        )}
        <HabitSavingsDialog input={savings} onClose={() => setSavings(null)} />
        {celebrated && (
          <p
            role="status"
            className="mt-3 rounded-xl bg-[#eff5d9] p-3 text-center text-sm text-[#40602f]"
          >
            {t('experience:habits.success')}
          </p>
        )}
        {settingsOpen && (
          <div className="mt-5 border-t border-gray-100 pt-4">
            <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold text-gray-700">
              <ChevronDown className="size-3.5" />
              {t('experience:habits.rhythm')}
            </h4>
            <div className="flex flex-wrap gap-2">
              {frequencies.map((option) => (
                <button
                  type="button"
                  key={option.key}
                  disabled={update.isPending || checkIn.isPending}
                  aria-pressed={timing.interval === option.seconds}
                  onClick={() => void changeFrequency(option.seconds)}
                  className={`rounded-full border px-3 py-2 text-xs disabled:opacity-50 ${timing.interval === option.seconds ? 'border-primary bg-primary text-white' : 'border-gray-200 text-gray-600'}`}
                >
                  {t(`experience:habits.frequency.${option.key}`)}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-gray-400">
              {t('experience:habits.rhythmBody')}
            </p>
          </div>
        )}
      </div>
    </article>
  )
}
