import { createFileRoute, useMatches } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'

import { ClearBg } from '@/components/organisms/ClearBg'
import { Header } from '@/components/organisms/Header'
import { PersonalTaskCard } from '@/components/organisms/PersonalTaskCard'
import { amplifyClient } from '@/utils/amplifyClient'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'

export const Route = createFileRoute('/_authed/profile/task/$id')({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['profile'])
  const queryClient = useQueryClient()
  const matches = useMatches()
  const context = matches[0].context
  const { id } = Route.useParams()

  const [personalTask, setPersonalTask] = useState<
    Schema['PersonalTask']['type'] | null
  >(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const loadTask = async () => {
      setIsLoading(true)
      try {
        const { data, errors } = await amplifyClient.models.PersonalTask.get({
          id,
        })

        if (errors) {
          console.error('Failed to load task:', errors)
          toast.error('Failed to load task')
          return
        }

        setPersonalTask(data)
      } catch (error) {
        console.error('Failed to load task:', error)
        toast.error('Failed to load task')
      } finally {
        setIsLoading(false)
      }
    }

    loadTask()
  }, [id])

  return (
    <div className="relative flex flex-col pb-8 md:pb-16">
      <ClearBg />

      <Header
        arrowPositon="left"
        onArrowClick={() => window.history.back()}
        title={t('myTasks')}
        className="max-md:hidden"
      />

      <Header
        title={t('myTasks')}
        arrowPositon="left"
        onArrowClick={() => window.history.back()}
        className="md:hidden"
      />

      <div className="flex flex-col gap-8 p-4 md:p-12 items-center">
        {isLoading && <LoadingSpinner />}

        {!isLoading && !personalTask && <Text>Task not found</Text>}

        {!isLoading && personalTask && (
          <PersonalTaskCard
            personalTask={personalTask}
            userId={context.userId}
            country={context.userCountry}
            onComplete={() => {
              queryClient.setQueryData(
                ['hasIncompleteTasks', context.userId],
                false,
              )
              queryClient.invalidateQueries({
                queryKey: ['hasIncompleteTasks'],
              })
            }}
          />
        )}
      </div>
    </div>
  )
}