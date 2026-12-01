import { createFileRoute } from '@tanstack/react-router'
import { LearningJournal } from '@/components/organisms/LearningJournal'
export const Route = createFileRoute(
  '/_authed/resources/_content/learning/$category/$challengeId/',
)({ component: Page })
function Page() {
  const { challengeId } = Route.useParams()
  return <LearningJournal key={challengeId} challengeId={challengeId} />
}
