import { useQuery } from '@tanstack/react-query'
import type { Schema } from 'amplify/data/resource'
import { amplifyClient } from '@/utils/amplifyClient'
import { throwIfErrors } from '@/utils/amplifyUtils'
import { AMPLIFY_LIST_LIMIT } from '@/constants/amplify'
import { useAppContext } from '@/hooks/useAppContext'
import { isInDateRange } from '@/utils/utils'

type PersonalTaskProgress = Schema['PersonalTaskProgress']['type']
type PersonalTask = Schema['PersonalTask']['type']

export type PersonalTaskProgressWithTask = Omit<
  PersonalTaskProgress,
  'personalTask'
> & {
  personalTask: PersonalTask | null
}

export function usePersonalTasks({
  userId,
  enabled = true,
}: {
  userId?: string
  enabled?: boolean
} = {}) {
  const context = useAppContext()
  const effectiveUserId = userId || context.userId

  return useQuery({
    queryKey: ['personalTasks', effectiveUserId],
    queryFn: async () => {
      if (!effectiveUserId) {
        return []
      }

      const personalTasksData =
        await amplifyClient.models.PersonalTaskProgress.list({
          filter: {
            userId: { eq: effectiveUserId },
          },
          limit: AMPLIFY_LIST_LIMIT,
        })

      throwIfErrors(personalTasksData.errors)

      const personalTasksWithContent = await Promise.all(
        personalTasksData.data.map(async (taskProgress) => {
          const { data: personalTask } =
            await amplifyClient.models.PersonalTask.get({
              id: taskProgress.personalTaskId,
            })

          return {
            ...taskProgress,
            personalTask,
          } as PersonalTaskProgressWithTask
        }),
      )

      const availableTasks = personalTasksWithContent.filter((progress) => {
        const task = progress.personalTask
        return isInDateRange(task?.startDate, task?.endDate)
      })

      return availableTasks
    },
    enabled: enabled && !!effectiveUserId,
    staleTime: 60 * 1000,
  })
}

export function useHasIncompleteTasks({
  userId,
  enabled = true,
}: {
  userId?: string
  enabled?: boolean
} = {}) {
  const context = useAppContext()
  const effectiveUserId = userId || context.userId

  return useQuery({
    queryKey: ['hasIncompleteTasks', effectiveUserId],
    queryFn: async () => {
      const result = await amplifyClient.models.PersonalTaskProgress.list({
        filter: {
          userId: { eq: effectiveUserId },
          completed: { eq: false },
        },
        limit: AMPLIFY_LIST_LIMIT,
      })

      throwIfErrors(result.errors)

      return result.data.length > 0
    },
    enabled: enabled && !!effectiveUserId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  })
}
