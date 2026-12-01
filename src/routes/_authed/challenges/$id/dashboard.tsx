import { Outlet, createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/_authed/challenges/$id/dashboard')({ component: DashboardLayout })
function DashboardLayout() {
  return <div className="mx-auto w-full px-4 py-6 md:px-8"><Outlet /></div>
}
