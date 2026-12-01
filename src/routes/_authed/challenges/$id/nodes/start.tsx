import { useEffect } from 'react'
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'
import type { ChallengeNodeType } from '@/types/challenge'
import { useReportDialog } from '@/components/organisms/ReportDialog'
import { Button } from '@/components/atoms/Button'
import { Header } from '@/components/organisms/Header'
import { StageContent } from '@/components/organisms/StageContent'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'

export const Route = createFileRoute('/_authed/challenges/$id/nodes/start')({
  component: RouteComponent,
})

const nodeTypeRouteMap: Record<ChallengeNodeType, string> = {
  article: '/challenges/$id/nodes/article',
  task: '/challenges/$id/nodes/task',
  quiz: '/challenges/$id/nodes/quiz',
  diagnostic_quiz: '/challenges/$id/nodes/diagnostic',
  map: '/challenges/$id/nodes/map',
  ile: '/challenges/$id/nodes/ile',
  habit_selection: '/challenges/$id/nodes/habit-selection',
  commitment: '/challenges/$id/nodes/commitment',
}

function RouteComponent() {
  const { t } = useTranslation('challenges')
  const { open } = useReportDialog()
  const { id } = Route.useParams()
  const navigate = useNavigate()
  const router = useRouter()
  const { currentNode } = useChallengeRouteData()

  useEffect(() => {
    const route = nodeTypeRouteMap[currentNode.type as ChallengeNodeType]
    if (route) {
      navigate({
        to: route,
        params: { id },
        replace: true,
      })
    }
  }, [currentNode.type, id, navigate])

  return (
    <StageContent>
      <Header title={t('startingChallenge')} className="border-x" sticky />
      <StageContent.Content className="items-center justify-center">
        <div className="flex flex-col gap-4 items-center justify-center pt-24 pb-40">
          <LoadingSpinner />
          <Text>{t('shouldTakeLessThanSecond')}</Text>
        </div>
      </StageContent.Content>
      <StageContent.Footer>
        <div className="flex flex-col gap-4 items-center">
          <Text>{t('notStarting')}</Text>
          <Button
            onClick={() => router.invalidate()}
            className="w-full md:w-80"
          >
            {t('retry')}
          </Button>
          <Button onClick={() => open()} className="w-full md:w-80" variant="secondary">
            {t('reportThisProblem')}
          </Button>
        </div>
      </StageContent.Footer>
    </StageContent>
  )
}
