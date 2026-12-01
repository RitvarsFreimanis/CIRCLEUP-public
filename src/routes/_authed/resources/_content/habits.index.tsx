import { createFileRoute } from '@tanstack/react-router'
import { HabitTrackerPage } from '@/components/organisms/HabitTrackerPage'

// Explicit index route outranks the generic /resources/$slug fallback.
export const Route = createFileRoute('/_authed/resources/_content/habits/')({
  component: AllHabitsPage,
})

function AllHabitsPage() {
  return <HabitTrackerPage />
}
