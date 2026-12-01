import {
  createFileRoute,
  useMatches,
  useNavigate,
} from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { Button } from '@/components/atoms/Button'
import { QuizResults } from '@/components/organisms/QuizResults'
import {
  useChallengeQuizzes,
  useSecureChallengeProgression,
} from '@/hooks/useChallengeProgress'

export const Route = createFileRoute(
  '/_authed/challenges/$id/dashboard/quizzes/$code',
)({
  component: RouteComponent,
})

function RouteComponent() {
  const { id, code } = Route.useParams()
  const { t } = useTranslation(['challenges'])
  const matches = useMatches()
  const context = matches[0]?.context
  const navigate = useNavigate()
  const { readOnly } = useChallengeRouteData()

  const { progressChallengeAsync, isLoading: isJumping } =
    useSecureChallengeProgression({ challengeId: id })

  const { data, isLoading } = useChallengeQuizzes({
    userId: context.userId,
    challengeId: id,
    userCountry: context.userCountry || 'lv',
  })

  const quiz = data?.quizzes.find((q) => q.contentCode === code)

  if (isLoading) {
    return <LoadingSpinner />
  }

  if (!quiz) {
    return <Text>Quiz not found</Text>
  }

  const canRedo = !readOnly

  return (
    <div className="w-full flex flex-col items-center gap-4">
      <QuizResults
        attempts={quiz.attempts}
        passed={quiz.passed}
        country={context.userCountry || 'lv'}
        disableContinue={true}
        onRetake={() => {}}
        onContinue={() => {}}
        hideActions={true}
      />
      {canRedo && (
        <Button
          className="w-full max-w-[480px]"
          disabled={isJumping}
          onClick={async () => {
            await progressChallengeAsync({
              actionType: 'JUMP_TO_NODE',
              actionData: { nodeId: quiz.nodeId },
            })
            navigate({ to: '/challenges/$id/nodes/quiz', params: { id } })
          }}
        >
          {t('challenges:retakeQuiz')}
        </Button>
      )}
    </div>
  )
}
