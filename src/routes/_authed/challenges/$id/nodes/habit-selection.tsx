import { useHabitChallengeSlots } from '@/hooks/useHabitChallengeSlots'
import { createFileRoute, useMatches, useRouter } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'

import { Button } from '@/components/atoms/Button'
import { ChallengeContinueButton } from '@/components/organisms/ChallengeFlowContext'
import { Text } from '@/components/atoms/Text'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { ClearBg } from '@/components/organisms/ClearBg'
import { Header } from '@/components/organisms/Header'
import { HabitCard } from '@/components/organisms/HabitCard'
import {
  useChallengeHabit,
  useChallengeHabits,
  useSecureChallengeProgression,
} from '@/hooks/useChallengeProgress'
import { useAllUserHabits } from '@/hooks/useHabits'

export const Route = createFileRoute(
  '/_authed/challenges/$id/nodes/habit-selection',
)({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['challenges', 'resources', 'experience'])
  const { id } = Route.useParams()
  const router = useRouter()
  const matches = useMatches()
  const context = matches[0].context

  const { currentNode, userChallengeData, canGoBack } = useChallengeRouteData()

  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null)

  const { data: challengeHabits, isLoading: challengeHabitsLoading } =
    useChallengeHabits(id)

  const { data: challengeHabit, isLoading: challengeHabitLoading } =
    useChallengeHabit({
      userId: context.userId,
      challengeId: id,
      enabled: !!userChallengeData.selectedHabitId,
    })

  const selectedChallengeHabit = challengeHabit as any
  const { data: habits, isLoading: userHabitsLoading } = useAllUserHabits(
    context.userId,
    context.userCountry,
  )

  const { progressChallengeAsync, isLoading } = useSecureChallengeProgression({
    challengeId: id,
    invalidateRouter: false,
  })

  const alreadySelected = !!userChallengeData.selectedHabitId
  const challengeProgress = useHabitChallengeSlots(id, alreadySelected)
  const SubmitButton = alreadySelected ? ChallengeContinueButton : Button

  const hasNextNode =
    Array.isArray(currentNode?.transitions) &&
    currentNode.transitions.some((transition) => !!transition?.targetNodeId)

  const isActive = !!userChallengeData.active
  const isWaitingForHabitCompletion =
    !!userChallengeData.waitingForHabitCompletion

  const shouldShowSubmitButton = !alreadySelected
    ? isActive && !isWaitingForHabitCompletion
    : isActive && !isWaitingForHabitCompletion

  const isFinishAction =
    alreadySelected && !hasNextNode && isActive && !isWaitingForHabitCompletion

  const selectedCommittedHabit = useMemo(() => {
    if (!alreadySelected || !habits || !selectedChallengeHabit?.id) return null

    return (
      (habits as any[]).find(
        (h: any) => h.id === selectedChallengeHabit.id && h.progress,
      ) ?? null
    )
  }, [alreadySelected, habits, challengeHabit])

  const remaining = useMemo(() => {
    if (!alreadySelected) return 0

    const required =
      challengeProgress.data?.required ??
      selectedChallengeHabit?.requiredCompletions ??
      0
    const completions = challengeProgress.data?.completed ?? 0
    return Math.max(0, required - completions)
  }, [alreadySelected, challengeHabit, challengeProgress.data])

  const pageLoading =
    challengeHabitsLoading ||
    (alreadySelected && (challengeHabitLoading || userHabitsLoading))

  const handleSubmit = async () => {
    if (!alreadySelected && !selectedHabitId) {
      toast.error(t('challenges:pleaseSelectHabit'))
      return
    }

    try {
      if (alreadySelected) {
        const result = await progressChallengeAsync({
          actionType: 'CONTINUE',
          actionData: { choice: userChallengeData.selectedHabitId },
        })
        if (!result?.success) return
        await router.invalidate()
      } else {
        const result = await progressChallengeAsync({
          actionType: 'HABIT_SELECT',
          actionData: { habitId: selectedHabitId! },
        })
        if (!result?.success) return
        await router.navigate({
          to: '/resources/habits/{-$challengeId}',
          params: { challengeId: id },
        })
      }
    } catch (error) {
      if (!alreadySelected) toast.error(t('challenges:failedToSelectHabit'))
      console.error('Submit error:', error)
    }
  }

  const handleBack = async () => {
    if (currentNode.previousNodeId) {
      try {
        await progressChallengeAsync({
          actionType: 'GO_BACK',
          actionData: undefined,
        })
      } catch (error) {
        toast.error(t('challenges:failedToGoBack'))
        console.error('Back error:', error)
      }
    }
  }

  if (pageLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <LoadingSpinner />
      </div>
    )
  }

  return (
    <div className="relative flex flex-col">
      <ClearBg />
      <Header
        title={
          alreadySelected
            ? remaining > 0
              ? t('challenges:habitAlreadySelected', { remaining })
              : t('challenges:challengeHabitComplete')
            : t('challenges:chooseYourHabit')
        }
        className="border-0 min-h-0! py-4"
        arrowPositon={canGoBack ? 'left' : undefined}
        onArrowClick={canGoBack ? handleBack : undefined}
      />

      <div className="flex flex-col items-center px-6 py-8 md:py-16">
        <div className="w-full max-w-md space-y-4">
          {!alreadySelected ? (
            <>
              <Text variant="body" className="text-center mb-6">
                {t('challenges:selectHabitDescription')}
              </Text>

              {challengeHabits?.map((ch) => (
                <button
                  key={ch.habitId}
                  onClick={() => setSelectedHabitId(ch.habitId)}
                  className={`w-full p-4 rounded-lg border-2 transition-all text-left ${
                    selectedHabitId === ch.habitId
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <Text variant="body" className="font-semibold mb-1" as="div">
                    {ch.habitTitle}
                  </Text>

                  {ch.habitDescription && (
                    <Text variant="small" className="mb-4" as="div">
                      {ch.habitDescription}
                    </Text>
                  )}

                  <Text variant="small" as="div">
                    {t('challenges:completeTimes', {
                      count: ch.requiredCompletions,
                    })}
                  </Text>
                </button>
              ))}
            </>
          ) : (
            <>
              {remaining > 0 && (
                <Text variant="body" className="text-center mb-6">
                  {t('challenges:alreadySelectedDescription')}
                </Text>
              )}

              {challengeProgress.data && (
                <Text variant="ui-label" className="text-primary">
                  {t('experience:habitSlots.progress', {
                    done: challengeProgress.data.completed,
                    total: challengeProgress.data.required,
                  })}
                </Text>
              )}
              {selectedCommittedHabit ? (
                <HabitCard
                  habit={selectedCommittedHabit}
                  userId={context.userId}
                  challengeId={id}
                />
              ) : (
                <div className="rounded-2xl shadow-7 p-5">
                  <Text variant="body">{t('resources:noCommittedHabits')}</Text>
                </div>
              )}
            </>
          )}

          {shouldShowSubmitButton && (
            <SubmitButton
              onClick={handleSubmit}
              disabled={(!alreadySelected && !selectedHabitId) || isLoading}
              className="w-full mt-6"
            >
              {isLoading
                ? t('challenges:selecting')
                : !alreadySelected
                  ? t('challenges:confirmSelection')
                  : isFinishAction
                    ? t('challenges:finishChallenge')
                    : t('challenges:continue')}
            </SubmitButton>
          )}
        </div>
      </div>
    </div>
  )
}
