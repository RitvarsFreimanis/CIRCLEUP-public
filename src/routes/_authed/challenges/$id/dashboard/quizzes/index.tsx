import { Link, createFileRoute, useMatches } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { CompletionIndicator } from '@/components/organisms/CompletionIndicator'
import { useChallengeQuizzes } from '@/hooks/useChallengeProgress'

export const Route = createFileRoute(
  '/_authed/challenges/$id/dashboard/quizzes/',
)({
  component: RouteComponent,
})

function RouteComponent() {
  const { id } = Route.useParams()
  const { t } = useTranslation(['challenges', 'common'])
  const matches = useMatches()
  const context = matches[0]?.context

  const { data, isLoading } = useChallengeQuizzes({
    userId: context.userId,
    challengeId: id,
    userCountry: context.userCountry || 'lv',
  })

  const quizzes = data?.quizzes || []

  return (
    <div className="shadow-5 rounded-2xl p-7 flex flex-col gap-7 w-full">
      <div className="flex items-center justify-between">
        <Text variant="h4" mobileVariant="h3" className="text-black!">
          {t('challenges:challengeQuizzes')}
        </Text>
      </div>
      <div className="flex flex-col gap-3">
        {isLoading && <LoadingSpinner />}
        {!isLoading && quizzes.length === 0 && (
          <Text>{t('challenges:noQuizzesAttempted')}</Text>
        )}
        {quizzes.map((quiz) => (
          <Link
            key={quiz.contentCode}
            to="/challenges/$id/dashboard/quizzes/$code"
            params={{ id, code: quiz.contentCode }}
            className="flex items-center py-4 pl-6 pr-3 justify-between bg-[#E3E3E333] rounded-md"
          >
            <div className="flex flex-col gap-1">
              <Text variant="ui-label" className="text-black!">
                {quiz.quizName}
              </Text>
              <Text variant="small" className="text-gray-500">
                {t('challenges:bestScore')}: {quiz.bestScore}% •{' '}
                {quiz.totalAttempts} {t('challenges:attempts')}
              </Text>
            </div>
            {quiz.passed && <CompletionIndicator completed />}
          </Link>
        ))}
      </div>
    </div>
  )
}
