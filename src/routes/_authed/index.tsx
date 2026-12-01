import { createFileRoute, useMatches } from '@tanstack/react-router'

import { HomeLcaReminder } from '@/components/organisms/HomeLcaReminder'
import { ProfileDashboard } from '@/components/organisms/ProfileDashboard'

// Preserve imports used by existing event pages after the feed moved.
export { LocationPreviewMap, EventDescription, PublicEventCard } from './community'

export const Route = createFileRoute('/_authed/')({ component: HomePage })

function HomePage() {
  const matches = useMatches()
  const { userId, userCountry } = matches[0].context

  return (
    <>
      {userId && userCountry && (
        <HomeLcaReminder key={userId} userId={userId} country={userCountry} />
      )}
      <ProfileDashboard />
    </>
  )
}
