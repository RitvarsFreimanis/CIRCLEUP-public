import { createFileRoute } from '@tanstack/react-router'
import { ChallengeImpactCards } from '@/components/organisms/ChallengeImpactCards'
export const Route = createFileRoute('/_authed/challenges/$id/dashboard/impact')({ component: ImpactRoute })
function ImpactRoute() { const { id } = Route.useParams(); return <ChallengeImpactCards challengeId={id} /> }
