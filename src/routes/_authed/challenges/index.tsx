import { createFileRoute } from '@tanstack/react-router'
import { ChallengeDomainDashboard } from '@/components/organisms/ChallengeDomainDashboard'

export const Route = createFileRoute('/_authed/challenges/')({ component: ChallengesPage })

function ChallengesPage() {
  return <ChallengeDomainDashboard />
}
