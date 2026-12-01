import { Outlet, createFileRoute } from '@tanstack/react-router'
import { ProfileNavMenu } from '@/components/organisms/ProfileNavMenu'

export const Route = createFileRoute('/_authed/profile')({
  component: ProfileLayout,
})

function ProfileLayout() {
  return (
    <>
      <ProfileNavMenu />
      <Outlet />
    </>
  )
}
