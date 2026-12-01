import { createFileRoute } from '@tanstack/react-router'
import { LearningJournal } from '@/components/organisms/LearningJournal'
export const Route = createFileRoute(
  '/_authed/resources/_content/learning/$category/',
)({ component: Page })
function Page() {
  const { category } = Route.useParams()
  return <LearningJournal key={category} initialCategory={category} />
}
