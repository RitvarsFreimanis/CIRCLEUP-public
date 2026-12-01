import { Link, Outlet, createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/admin')({
  beforeLoad: ({ context }) => {
    if (!context.isAdmin) {
      throw redirect({
        to: '/',
      })
    }
  },
  component: AdminLayout,
})

function AdminLayout() {
  return (
    <div className="flex flex-col h-screen">
      <header className="border-b p-4 flex gap-4 items-center bg-white z-10">
        <h1 className="text-xl font-bold">Admin Panel</h1>
        <nav className="flex min-w-0 flex-wrap gap-x-4 gap-y-2">
          <Link to="/admin/moderation" className="hover:underline">
            Moderation
          </Link>
          <Link to="/admin" className="hover:underline">
            Challenges
          </Link>
          <Link to="/admin/content" className="hover:underline">
            Content
          </Link>
          <Link to="/admin/ile-page" className="whitespace-nowrap hover:underline">
            ILE Page
          </Link>
          <Link to="/admin/stories" className="hover:underline">
            Stories
          </Link>
          <Link to="/admin/reports" className="hover:underline">
            Reports
          </Link>

          <Link to="/admin/map" className="hover:underline">
            Map
          </Link>
          <Link to="/admin/documents" className="hover:underline">
            Documents
          </Link>
          <Link to="/admin/faq" className="hover:underline">
            FAQ
          </Link>
          <Link to="/admin/userdata" className="hover:underline">
            User Data Export
          </Link>
          <Link to="/admin/smartbin" className="hover:underline">
            SmartBin Export
          </Link>
          <Link to="/admin/habits" className="hover:underline">
            Habits
          </Link>
          <Link to="/admin/personal-tasks" className="hover:underline">
            Personal Tasks
          </Link>
          <Link to="/admin/notifications" className="hover:underline">
            Notifications
          </Link>
        </nav>
        <div className="ml-auto">
          <Link to="/" className="text-sm text-gray-500 hover:text-gray-900">
            Exit
          </Link>
        </div>
      </header>
      <div className="flex-1 overflow-auto bg-gray-50">
        <Outlet />
      </div>
    </div>
  )
}
