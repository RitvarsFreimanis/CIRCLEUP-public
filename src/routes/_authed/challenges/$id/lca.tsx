import { createFileRoute, useRouter } from '@tanstack/react-router'
import { ChallengeLcaDialog } from '@/components/organisms/ChallengeLcaDialog'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'

interface LcaSearch {
  context?: 'task' | 'completion'
  lcaRequestId?: string
}
export const Route = createFileRoute('/_authed/challenges/$id/lca')({
  validateSearch: (search: Record<string, unknown>): LcaSearch => ({
    context: search.context === 'completion' ? 'completion' : 'task',
    lcaRequestId:
      typeof search.lcaRequestId === 'string' && search.lcaRequestId.trim()
        ? search.lcaRequestId
        : undefined,
  }),
  component: RouteComponent,
})
function RouteComponent() {
  const { id } = Route.useParams()
  const { lcaRequestId } = Route.useSearch()
  const router = useRouter()
  const state = useChallengeRouteData()
  return (
    <ChallengeLcaDialog
      selection={{
        challengeId: id,
        requestId: lcaRequestId,
        general: !lcaRequestId,
      }}
      onClose={() => {
        void router.navigate({
          to: state.userChallengeData.pendingStoryPrompt
            ? '/challenges/$id/story-prompt'
            : '/challenges/$id/dashboard/impact',
          params: { id },
          replace: true,
        })
      }}
    />
  )
}
