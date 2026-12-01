import { HabitChallengeSlots } from '@/components/organisms/HabitChallengeSlots'
import { useHabitChallengeSlots } from '@/hooks/useHabitChallengeSlots'
import { createFileRoute, useMatches, useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useEffect } from 'react'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { TaskCard } from '@/components/organisms/TaskCard'
import { useDashboardTutorialTasks } from '@/hooks/useChallengeTasks'
import { useChallengeHabits } from '@/hooks/useChallengeProgress'

export const Route = createFileRoute(
  '/_authed/challenges/$id/dashboard/tutorial',
)({
  component: RouteComponent,
})

function RouteComponent() {
  const router = useRouter()
  const { userChallengeData, readOnly, outstandingLcaRequests, country } =
    useChallengeRouteData()
  const { id } = Route.useParams()
  const matches = useMatches()
  const context = matches[0]?.context

  const { t } = useTranslation(['challenges', 'common', 'experience'])
  const { tutorialTasks } = useDashboardTutorialTasks({
    challengeId: id,
    userId: context.userId,
    userCountry: context.userCountry,
  })

  const isWaitingForHabit = !!userChallengeData.waitingForHabitCompletion
  const selectedHabitId = userChallengeData.selectedHabitId ?? ''
  const contentRoute = readOnly
    ? '/challenges/$id/dashboard'
    : '/challenges/$id/nodes/start'

  useEffect(() => {
    if (!selectedHabitId) {
      void router.navigate({ to: contentRoute, params: { id }, replace: true })
    }
  }, [selectedHabitId, contentRoute, id, router])

  const { data: challengeHabits } = useChallengeHabits(id, {
    enabled: isWaitingForHabit && !!selectedHabitId,
  })

  const slots = useHabitChallengeSlots(id, !!selectedHabitId)

  const requiredCompletions =
    challengeHabits?.find((h) => h.habitId === selectedHabitId)
      ?.requiredCompletions ?? 0
  const totalCompletions = slots.data?.completed ?? 0
  const remaining = Math.max(
    0,
    (slots.data?.required ?? requiredCompletions) - totalCompletions,
  )

  const tutorialsCompleted = tutorialTasks.every((t) => t.completed)

  if (!selectedHabitId) return null

  if (tutorialTasks.length == 0) {
    return (
      <div className="w-full flex flex-col items-center gap-6 p-4">
        <Text variant="h3-mobile">{t('challenges:noTutorialsYet')}</Text>
        <Button
          className="w-fit"
          onClick={() =>
            router.navigate({
              to: '/resources/habits/{-$challengeId}',
              params: { challengeId: id },
            })
          }
        >
          {t('common:checkHabitTracker')}
        </Button>
      </div>
    )
  }

  return (
    <div className="w-full flex flex-col items-center gap-6 p-4">
      {isWaitingForHabit ? (
        <Text>{t('challenges:completeHabitMoreTimes', { remaining })}</Text>
      ) : (
        !tutorialsCompleted && <Text>{t('challenges:markHabitAsDone')}</Text>
      )}
      <HabitChallengeSlots challengeId={id} />
      {tutorialTasks.map((task) => (
        <TaskCard
          key={`${task.code}-${task.country}`}
          taskCode={task.code}
          taskCountry={task.country}
          userId={context.userId}
          challengeId={id}
          selectedHabitId={userChallengeData.selectedHabitId}
        />
      ))}
    </div>
  )
}
