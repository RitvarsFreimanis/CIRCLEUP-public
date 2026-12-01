import { createFileRoute } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'

import { Text } from '@/components/atoms/Text'
import { Button } from '@/components/atoms/Button'
import { Header } from '@/components/organisms/Header'
import { StageContent } from '@/components/organisms/StageContent'
import { useSecureChallengeProgression } from '@/hooks/useChallengeProgress'
import CommitmentIcon from '@/assets/icons/commitment.svg?react'

export const Route = createFileRoute(
  '/_authed/challenges/$id/nodes/commitment',
)({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation('challenges')
  const { id } = Route.useParams()
  const { currentNode, canGoBack, userChallengeData } =
    useChallengeRouteData()

  const { progressChallengeAsync, isLoading } = useSecureChallengeProgression({
    challengeId: id,
  })

  const guidance = (() => {
    try {
      const parsed =
        typeof currentNode.guidance === 'string'
          ? JSON.parse(currentNode.guidance)
          : currentNode.guidance
      return parsed || {}
    } catch {
      return {}
    }
  })()

  const hasChoices = currentNode.transitions.some(
    (t) => t.condition.type === 'equal',
  )

  const handleContinue = async (choice?: string) => {
    try {
      await progressChallengeAsync({
        actionType: 'CONTINUE',
        actionData: choice ? { choice } : undefined,
      })
    } catch (error) {
      toast.error(t('failedContinue'))
      console.error('Continue error:', error)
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

  const renderFooterButtons = () => {
    if (hasChoices) {
      return (
        <div className="flex w-full gap-6">
          {currentNode.transitions
            .filter((t) => t.condition.type === 'equal')
            .map((transition, index) => (
              <Button
                key={index}
                onClick={() => handleContinue(transition.label || '')}
                disabled={isLoading}
                variant={index === 0 ? 'primary' : 'secondary'}
                className="whitespace-normal w-full"
              >
                {transition.label || `Option ${index + 1}`}
              </Button>
            ))}
        </div>
      )
    }

    return (
      <Button
        onClick={() => handleContinue()}
        disabled={isLoading}
        className="w-full md:w-80"
      >
        {t('continue')}
      </Button>
    )
  }

  return (
    <StageContent>
      <Header
        title={t('readyForCommitment')}
        className="border-x"
        sticky
        arrowPositon={canGoBack ? 'left' : undefined}
        onArrowClick={handleBack}
      >
      </Header>
      <StageContent.Content className="pt-4 md:pt-8 max-w-[680px]">
        <div className="flex flex-col items-center gap-10 shadow-8 rounded-2xl p-10 py-12 ">
          <div className="p-8">
            <CommitmentIcon className="size-44" />
          </div>
          <Text variant="h2" className="text-black! text-center">
            {guidance.commitmentTitle}
          </Text>

          <div className="bg-[#BAE5A826] py-4 px-2.5 rounded-xl">
            <Text variant="h3-mobile" className="text-primary! text-center">
              {guidance.commitmentText}
            </Text>
          </div>

          {renderFooterButtons()}
        </div>
      </StageContent.Content>

    </StageContent>
  )
}
