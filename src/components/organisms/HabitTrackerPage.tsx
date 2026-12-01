import { useMatches, Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/atoms/Button'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { HabitTracker } from '@/components/organisms/HabitTracker'
import { AccountMenu } from '@/components/organisms/AccountMenu'
import { HabitImpactSummary } from '@/components/organisms/HabitImpactSummary'
import { HabitPicker } from '@/components/organisms/HabitPicker'
import { useHabitOverview } from '@/hooks/useHabitOverview'
import { richText } from '@/utils/experience'
import { ArrowLeft, Plus, Sprout } from 'lucide-react'
import {
  useChallengeHabit,
  useChallengeHabits,
  useSecureChallengeProgression,
} from '@/hooks/useChallengeProgress'
import { useAllUserHabits, useCommitToHabit } from '@/hooks/useHabits'


export function HabitTrackerPage({ challengeId }: { challengeId?: string }) {
  const { t } = useTranslation(['resources', 'experience'])
  const matches = useMatches()
  const context = matches[0].context
  const overview = useHabitOverview(context.userId)

  const [selectedHabitId, setSelectedHabitId] = useState<string>('')

  const {
    data: challengeHabit,
    isLoading: challengeHabitLoading,
    isError: challengeHabitError,
    refetch: refetchChallengeHabit,
  } = useChallengeHabit({
    userId: context.userId,
    challengeId: challengeId || '',
    enabled: !!challengeId,
  })

  const {
    data: challengeHabits,
    isLoading: challengeHabitsLoading,
    isError: challengeHabitsError,
    refetch: refetchChallengeHabits,
  } = useChallengeHabits(challengeId || '', {
    enabled: !!challengeId,
  })

  const {
    data: habits,
    isLoading: habitsLoading,
    isError: habitsError,
    refetch: refetchHabits,
  } = useAllUserHabits(context.userId, context.userCountry)

  const { mutateAsync: commitAsync, isPending: isCommitting } =
    useCommitToHabit()

  const { progressChallengeAsync, isLoading: isProgressingChallenge } =
    useSecureChallengeProgression({
      challengeId: challengeId || '',
    })

  const committedHabits = useMemo(() => {
    if (!habits) return []

    const committed = habits.filter((h) => h.progress)

    if (challengeId)
      return challengeHabit?.id
        ? committed.filter((h) => h.id === challengeHabit.id)
        : []

    return committed
  }, [habits, challengeId, challengeHabit])

  const uncommittedHabits = useMemo(() => {
    if (!habits) return []
    return habits.filter((h) => !h.progress)
  }, [habits])

  const availableChallengeHabits = useMemo(() => {
    if (!challengeId || !challengeHabits) return []

    return challengeHabits.map((ch) => ({
      id: ch.habitId,
      title: ch.habitTitle,
      description: ch.habitDescription,
      requiredCompletions: ch.requiredCompletions,
    }))
  }, [challengeId, challengeHabits])

  useEffect(() => {
    if (challengeHabit?.id && !selectedHabitId) {
      setSelectedHabitId(challengeHabit.id)
    }
  }, [challengeHabit, selectedHabitId])

  const handleCommit = async () => {
    if (!selectedHabitId) return

    try {
      if (challengeId && !challengeHabit) {
        const result = await progressChallengeAsync({
          actionType: 'HABIT_SELECT',
          actionData: { habitId: selectedHabitId },
        })
        if (!result?.success) return
        setSelectedHabitId('')
        toast.success(t('habitCommitSuccess'))
        return
      }

      const habit = habits?.find((h) => h.id === selectedHabitId)
      if (!habit) return

      await commitAsync({
        userId: context.userId,
        habitId: habit.id,
        customSecondsBetweenCheckIn: habit.secondsBetweenCheckIn || 86400,
      })

      setSelectedHabitId('')
      toast.success(t('habitCommitSuccess'))
    } catch (e: any) {
      toast.error(e.message || t('habitCommitFailed'))
    }
  }

  const isLoading =
    habitsLoading ||
    challengeHabitsLoading ||
    (!!challengeId && challengeHabitLoading)

  const showChallengeSelection =
    !!challengeId && !challengeHabit && availableChallengeHabits.length > 0

  return (
    <main className="min-h-full bg-[#f8faf4] px-4 pb-32 pt-6 md:px-8 md:pb-10 md:pt-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-6 flex items-start justify-between gap-4">
          <div>
            {challengeId && (
              <Link
                to="/challenges/$id/dashboard"
                params={{ id: challengeId }}
                className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary"
              >
                <ArrowLeft className="size-3.5" />
                {t('returnToChallenge')}
              </Link>
            )}
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#6a804a]">
              {t('experience:habits.kicker')}
            </p>
            <h1 className="mt-3 font-serif text-4xl text-[#294e3d]">
              {t('experience:habits.title')}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-gray-500">
              {t('experience:habits.intro')}
            </p>
          </div>
          <AccountMenu />
        </header>
        <div className="mb-6">
          <HabitImpactSummary
            links={overview.data || []}
            loading={overview.isPending}
            error={overview.isError}
            retry={() => { void overview.refetch() }}
          />
        </div>
        {isLoading && (
          <div
            role="status"
            className="flex justify-center rounded-3xl bg-white p-8"
          >
            <LoadingSpinner />
          </div>
        )}
        {!isLoading &&
          (habitsError || challengeHabitError || challengeHabitsError) && (
            <div role="alert" className="rounded-2xl bg-white p-5">
              <p>{t('experience:loadError')}</p>
              <button
                type="button"
                onClick={() => {
                  void refetchHabits()
                  void refetchChallengeHabit()
                  void refetchChallengeHabits()
                }}
                className="mt-3 font-semibold text-primary"
              >
                {t('experience:retry')}
              </button>
            </div>
          )}
        {!isLoading && !habitsError && (
          <>
            {committedHabits.length > 0 && (
              <HabitTracker
                habits={committedHabits}
                userId={context.userId}
                challengeId={challengeId}
                links={overview.data || []}
              />
            )}
            {!committedHabits.length && !showChallengeSelection && (
              <div className="rounded-3xl border border-dashed border-[#d8dfce] bg-white p-7 text-center">
                <Sprout className="mx-auto mb-3 size-10 text-[#7b9657]" />
                <h2 className="text-lg font-semibold text-[#294e3d]">
                  {t('experience:habits.start')}
                </h2>
                <p className="mt-2 text-sm text-gray-500">
                  {t('experience:habits.startBody')}
                </p>
              </div>
            )}
            {!challengeId && uncommittedHabits.length > 0 && (
              <details
                className="mt-6 rounded-3xl border border-gray-100 bg-white p-5"
                open={!committedHabits.length}
              >
                <summary className="flex cursor-pointer items-center gap-2 font-semibold text-[#294e3d]">
                  <Plus className="size-4" />
                  {t('experience:habits.add')}
                </summary>
                <div className="mt-4">
                  <HabitPicker
                    habits={uncommittedHabits}
                    selectedId={selectedHabitId}
                    onSelect={setSelectedHabitId}
                  />
                  <Button
                    className="mt-4"
                    onClick={handleCommit}
                    disabled={!selectedHabitId || isCommitting}
                  >
                    {isCommitting ? t('committing') : t('commit')}
                  </Button>
                </div>
              </details>
            )}
            {showChallengeSelection && (
              <section className="space-y-3">
                <h2 className="mb-4 text-lg font-semibold text-[#294e3d]">
                  {t('commitToHabit')}
                </h2>
                {availableChallengeHabits.map((habit) => (
                  <button
                    key={habit.id}
                    type="button"
                    aria-pressed={selectedHabitId === habit.id}
                    onClick={() => setSelectedHabitId(habit.id)}
                    className={`w-full rounded-3xl border-2 bg-white p-5 text-left ${selectedHabitId === habit.id ? 'border-primary' : 'border-gray-100'}`}
                  >
                    <strong className="block text-[#294e3d]">
                      {habit.title}
                    </strong>
                    <span className="mt-2 block text-sm text-gray-500">
                      {richText(habit.description)}
                    </span>
                    <span className="mt-3 block text-xs text-gray-400">
                      {t('completeTimes', { count: habit.requiredCompletions })}
                    </span>
                  </button>
                ))}
                <Button
                  onClick={handleCommit}
                  disabled={!selectedHabitId || isProgressingChallenge}
                >
                  {isProgressingChallenge ? t('committing') : t('commit')}
                </Button>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  )
}
