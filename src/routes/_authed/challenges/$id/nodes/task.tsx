import { createFileRoute, useMatches } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'

import { Button } from '@/components/atoms/Button'
import { ClearBg } from '@/components/organisms/ClearBg'
import { Header } from '@/components/organisms/Header'
import { TaskCard } from '@/components/organisms/TaskCard'
import { useNodeContent } from '@/hooks/useNodeContent'
import { useSecureChallengeProgression } from '@/hooks/useChallengeProgress'

export const Route = createFileRoute('/_authed/challenges/$id/nodes/task')({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation('challenges')
  const { id } = Route.useParams()
  const { currentNode, country, userChallengeData, canGoBack } =
    useChallengeRouteData()

  const matches = useMatches()
  const context = matches[0].context

  const [isTaskComplete, setIsTaskComplete] = useState(false)
  const [isTutorial, setIsTutorial] = useState(false)
  useEffect(() => {
    setIsTaskComplete(false)
    setIsTutorial(false)
  }, [currentNode.id])

  const { progressChallengeAsync, isLoading } = useSecureChallengeProgression({
    challengeId: id,
  })

  const {
    data: nodeContent,
    loadingElement,
    errorElement,
  } = useNodeContent({
    currentNode,
    expectedType: 'task',
    country,
  })

  if (loadingElement) return loadingElement
  if (errorElement) return errorElement

  const isTutorialTask = Boolean(nodeContent?.tutorial ?? isTutorial)

  const headerTitle = isTutorialTask
    ? t('HeaderTitleTutorial')
    : t('HeaderTitleTask')

  const handleContinue = async () => {
    try {
      if (import.meta.env.DEV) {
        console.info('[CircleUp LCA: task continue]', {
          challengeId: id,
          nodeId: currentNode.id,
          taskCode: currentNode.contentCode,
          taskCompleted: isTaskComplete,
          isTutorial: isTutorialTask,
        })
      }
      const result = await progressChallengeAsync({
        actionType: 'CONTINUE',
        actionData: {
          taskCompleted: isTaskComplete,
          isTutorial: isTutorialTask,
        },
      })
      if (
        isTaskComplete &&
        (result?.success || result?.error === 'tasks_incomplete')
      ) {
        window.dispatchEvent(
          new CustomEvent('circleup:task-continue-finished', {
            detail: { challengeId: id, nodeId: currentNode.id },
          }),
        )
      }
    } catch (error) {
      toast.error(t('progressionError'))
      console.error('Challenge progression error:', error)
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
        toast.error(t('failedGoBack'))
        console.error('Back error:', error)
      }
    }
  }

  return (
    <div className="relative flex flex-col">
      <ClearBg />
      <Header
        title={headerTitle}
        className="border-0 min-h-0! py-4"
        arrowPositon={canGoBack ? 'left' : undefined}
        onArrowClick={handleBack}
      ></Header>

      <div className="flex flex-col items-center px-4 py-5 md:py-8">
        <TaskCard
          key={currentNode.id}
          taskCode={currentNode.contentCode}
          taskCountry={context.userCountry}
          userId={context.userId}
          challengeId={id}
          onTaskCompleteChange={setIsTaskComplete}
          onTutorialDetected={setIsTutorial}
          autoStart={true}
          selectedHabitId={userChallengeData.selectedHabitId}
        />

        <div className="mt-4 flex gap-3 md:w-88 w-full">
          {isTaskComplete ? (
            <Button
              className="flex-1"
              onClick={handleContinue}
              disabled={isLoading}
            >
              {t('continue')}
            </Button>
          ) : (
            <Button
              className="flex-1"
              variant="outline"
              onClick={handleContinue}
              disabled={isLoading}
            >
              {t('flow.doLater')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
