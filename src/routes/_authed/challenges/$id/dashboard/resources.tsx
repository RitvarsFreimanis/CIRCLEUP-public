import { createFileRoute } from '@tanstack/react-router'
import { ChallengeResourceShelf } from '@/components/organisms/ChallengeResourceShelf'
export const Route = createFileRoute(
  '/_authed/challenges/$id/dashboard/resources',
)({ component: ChallengeResourceShelf })
