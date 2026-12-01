import { createFileRoute } from '@tanstack/react-router'
import { HabitTrackerPage } from '@/components/organisms/HabitTrackerPage'
import { ensureChallengeHabitRoute } from '@/utils/habitRoute'

export const Route = createFileRoute('/_authed/resources/_content/habits/{-$challengeId}')({
  beforeLoad: ({ params, context }) => ensureChallengeHabitRoute(params.challengeId, context.userId),
  component: ChallengeHabitPage,
})

function ChallengeHabitPage() {
  const { challengeId } = Route.useParams()
  return <HabitTrackerPage key={challengeId || 'all'} challengeId={challengeId} />
}
