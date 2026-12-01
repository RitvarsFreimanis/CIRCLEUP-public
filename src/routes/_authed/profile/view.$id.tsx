import {
  Outlet,
  createFileRoute,
  redirect,
} from '@tanstack/react-router'

import { ProfilePage, ProfileStats as SharedProfileStats } from '@/components/organisms/ProfilePage'

export const Route = createFileRoute('/_authed/profile/view/$id')({
  beforeLoad: ({ params, context, location }) => {
    const ownProfile = params.id === '0' || params.id === context.userId
    const pathname = location.pathname.replace(/\/+$/, '')
    // Preserve the old normalization of your real ID to your own profile.
    // Other users' profile routes and their child pages stay in place.
    if (params.id === context.userId || (ownProfile && pathname === `/profile/view/${params.id}`)) {
      throw redirect({ to: '/', replace: true })
    }
  },
  component: ProfileRoute,
})

function ProfileRoute() {
  const { id } = Route.useParams()

  return (
    <ProfilePage profileId={id}>
      <Outlet />
    </ProfilePage>
  )
}

// Preserve the existing route export and its current-profile behavior.
export function ProfileStats() {
  const { id } = Route.useParams()
  return <SharedProfileStats profileId={id} />
}
