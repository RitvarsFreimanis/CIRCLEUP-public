import { Link, createFileRoute, useMatches } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'

import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { ClearBg } from '@/components/organisms/ClearBg'
import { Header } from '@/components/organisms/Header'
import { CompletionIndicator } from '@/components/organisms/CompletionIndicator'
import { useUserProfile } from '@/hooks/useUserProfile'
import { amplifyClient } from '@/utils/amplifyClient'

type PersonalTaskProgressWithTask = Omit<
  Schema['PersonalTaskProgress']['type'],
  'personalTask'
> & {
  personalTask: Schema['PersonalTask']['type']
}

export const Route = createFileRoute('/_authed/profile/my-tasks')({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['profile', 'common'])
  const [personalTasks, setPersonalTasks] = useState<
    Array<PersonalTaskProgressWithTask>
  >([])
  const [tasksLoading, setTasksLoading] = useState(false)
  const matches = useMatches()
  const context = matches[0].context

  const { data: userData, isLoading } = useUserProfile({
    filter: { id: context.userId },
  })

  useEffect(() => {
    const loadTasks = async () => {
      const user = userData?.[0]
      if (!user) return

      setTasksLoading(true)
      try {
        const personalTasksData =
          await amplifyClient.models.PersonalTaskProgress.list({
            filter: {
              userId: { eq: user.id },
            },
            limit: 10000000,
          })

        const personalTasksWithContent = await Promise.all(
          personalTasksData.data.map(async (taskProgress) => {
            const { data: personalTask } =
              await amplifyClient.models.PersonalTask.get({
                id: taskProgress.personalTaskId,
              })

            return {
              ...taskProgress,
              personalTask,
            }
          }),
        )

        setPersonalTasks(
          personalTasksWithContent as Array<PersonalTaskProgressWithTask>,
        )
      } catch (error) {
        console.error(error)
        toast.error(t('profile:failedLoadTasks'))
        setPersonalTasks([])
      } finally {
        setTasksLoading(false)
      }
    }

    loadTasks()
  }, [userData])

  const contentLoading = isLoading || tasksLoading
  return (
    <div className="relative flex flex-col pb-8 md:pb-16">
      <ClearBg />
      <Header title={t('profile:myTasks')} className="max-md:hidden" />
      <Header
        title={t('profile:myTasks')}
        arrowPositon="left"
        arrowTo="/profile/view/0"
        className="md:hidden"
      />
      <div className="flex flex-col gap-8 p-4 md:p-12">
        <div className="shadow-5 rounded-2xl p-4 md:p-7 flex flex-col gap-7">
          <div className="flex items-center justify-between">
            <Text variant="h4" mobileVariant="h3" className="text-black!">
              {t('profile:myPersonalTasks')}
            </Text>
          </div>
          <div className="flex flex-col gap-3">
            {contentLoading && (
              <div className="flex justify-center">
                <LoadingSpinner />
              </div>
            )}
            {!contentLoading && personalTasks.length === 0 && (
              <Text>{t('profile:noPersonalTasks')}</Text>
            )}
            {personalTasks.map((task) => (
              <Link
                key={task.personalTaskId}
                to="/profile/task/$id"
                params={{ id: task.personalTaskId }}
                className={`${task.completed && 'pointer-events-none opacity-50'} flex items-center py-4 pl-6 pr-3 justify-between bg-[#E3E3E333] rounded-md`}
              >
                <Text variant="ui-label" className="text-black!">
                  {task.personalTask?.taskName || '-'}
                </Text>
                {task.completed && <CompletionIndicator completed />}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
