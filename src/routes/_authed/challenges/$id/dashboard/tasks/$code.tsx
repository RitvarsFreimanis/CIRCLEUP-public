import { Link, createFileRoute, useMatches } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/atoms/Button'
import { TaskCard } from '@/components/organisms/TaskCard'

export const Route = createFileRoute(
  '/_authed/challenges/$id/dashboard/tasks/$code',
)({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['challenges', 'experience'])
  const { id, code } = Route.useParams()
  const matches = useMatches()
  const context = matches[0].context
  const [isCompleted, setIsCompleted] = useState(false)

  return (
    <div className="flex flex-col gap-8 p-2 md:p-12 items-center w-full">
      <TaskCard
        taskCode={code}
        taskCountry={context.userCountry}
        userId={context.userId}
        challengeId={id}
        onTaskCompleteChange={(isComplete) => {
          setIsCompleted(isComplete)
        }}
      />
      {isCompleted && (
        <Link
          to="/challenges/$id/dashboard/impact"
          params={{ id }}
          className="w-full max-w-[480px]"
        >
          <Button>{t('experience:lcaFollowup.overview')}</Button>
        </Link>
      )}
    </div>
  )
}
