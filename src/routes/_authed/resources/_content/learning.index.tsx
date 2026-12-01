import { createFileRoute } from '@tanstack/react-router'
import { LearningJournal } from '@/components/organisms/LearningJournal'
export const Route = createFileRoute('/_authed/resources/_content/learning/')({
  component: LearningJournal,
})
