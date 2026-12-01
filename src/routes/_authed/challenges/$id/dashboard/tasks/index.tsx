import { useChallengeDomainGroupTasks } from '@/hooks/useChallengeDomainGroupTasks'
import { Link, createFileRoute, useMatches } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { CompletionIndicator } from '@/components/organisms/CompletionIndicator'
import { useChallengeTasks } from '@/hooks/useChallengeTasks'

export const Route = createFileRoute(
  '/_authed/challenges/$id/dashboard/tasks/',
)({
  component: RouteComponent,
})

function RouteComponent() {
  const { id } = Route.useParams()
  const { t } = useTranslation(['profile', 'common'])
  const matches = useMatches()
  const context = matches[0]?.context

  const { data, isLoading: tasksLoading } = useChallengeTasks({
    userId: context.userId,
    challengeId: id,
  })

  const group = useChallengeDomainGroupTasks(
    context.userId,
    [id],
    context.userCountry || 'gb',
  )
  const globalTasks = data?.tasks || []
  const assigned = (group.data || []).filter(
    (task) =>
      task.personalTaskId ||
      !globalTasks.some(
        (row) =>
          row.taskCode === task.taskCode &&
          row.taskCountry === task.taskCountry,
      ),
  )

  return (
    <div className="shadow-5 rounded-2xl p-7 flex flex-col gap-7 w-full">
      <div className="flex items-center justify-between">
        <Text variant="h4" mobileVariant="h3" className="text-black!">
          {t('profile:challengeTasks')}
        </Text>
      </div>
      <div className="flex flex-col gap-3">
        {tasksLoading && <LoadingSpinner />}
        {!tasksLoading &&
          !group.isPending &&
          globalTasks.length === 0 &&
          assigned.length === 0 && <Text>{t('profile:noChallengeTasks')}</Text>}
        {group.isPending && <LoadingSpinner />}
        {group.isError && (
          <button
            type="button"
            onClick={() => {
              void group.refetch()
            }}
          >
            {t('common:retry')}
          </button>
        )}
        {assigned.map((task) => (
          <Link
            key={`${task.assignmentId}:${task.personalTaskId || task.taskCode}`}
            to={
              task.personalTaskId
                ? '/profile/task/$id'
                : '/challenges/$id/dashboard/tasks/$code'
            }
            params={
              task.personalTaskId
                ? { id: task.personalTaskId }
                : { id, code: task.taskCode || '' }
            }
            className="flex items-center justify-between gap-3 rounded-md bg-[#E3E3E333] py-4 pl-6 pr-3"
          >
            <Text variant="ui-label" className="text-black!">
              {task.title}
            </Text>
            {task.completed && <CompletionIndicator completed />}
          </Link>
        ))}
        {globalTasks.map((task) => (
          <Link
            key={`${task.taskCode}-${task.taskCountry}`}
            to="/challenges/$id/dashboard/tasks/$code"
            params={{ id, code: task.taskCode }}
            className="flex items-center py-4 pl-6 pr-3 justify-between bg-[#E3E3E333] rounded-md"
          >
            <Text variant="ui-label" className="text-black!">
              {task.contentTask?.taskName || '-'}
            </Text>
            {task.completed && <CompletionIndicator completed />}
          </Link>
        ))}
      </div>
    </div>
  )
}
