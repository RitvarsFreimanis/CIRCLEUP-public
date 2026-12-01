import { useQuery } from '@tanstack/react-query'
import type { Schema } from 'amplify/data/resource'
import { amplifyClient } from '@/utils/amplifyClient'
import { throwIfErrors } from '@/utils/amplifyUtils'
import { AMPLIFY_LIST_LIMIT } from '@/constants/amplify'

type UserTaskProgress = Omit<
  Schema['UserTaskProgress']['type'],
  'contentTask'
> & {
  contentTask: Schema['ContentTask']['type']
}

type ContentTaskType = Schema['ContentTask']['type']

export function useChallengeTasks({
  userId,
  challengeId,
  filter,
  enabled = true,
}: {
  userId: string
  challengeId: string
  filter?: {
    completed?: boolean
  }
  enabled?: boolean
}) {
  return useQuery({
    queryKey: ['challengeTasks', userId, challengeId, filter],
    queryFn: async () => {
      const globalTasksData = await amplifyClient.models.UserTaskProgress.list({
        filter: {
          userId: { eq: userId },
          challengeId: { eq: challengeId },
        },
        limit: AMPLIFY_LIST_LIMIT,
      })

      const globalTasksWithContent = await Promise.all(
        globalTasksData.data.map(async (taskProgress) => {
          const { data: contentTask } =
            await amplifyClient.models.ContentTask.get({
              code: taskProgress.taskCode,
              country: taskProgress.taskCountry,
            })

          return {
            ...taskProgress,
            contentTask,
          }
        }),
      )

      let tasks = globalTasksWithContent as Array<UserTaskProgress>

      if (filter?.completed !== undefined) {
        tasks = tasks.filter((task) => task.completed === filter.completed)
      }
      tasks = tasks.filter((task) => !task.contentTask?.tutorial)

      return {
        tasks,
        totalTasks: tasks.length,
        completedTasks: tasks.filter((task) => task.completed).length,
      }
    },
    enabled: enabled && !!userId && !!challengeId,
    staleTime: 60 * 1000,
  })
}

export function useUserTaskProgress({
  userId,
  challengeId,
  enabled = true,
}: {
  userId: string
  challengeId: string
  enabled?: boolean
}) {
  return useQuery({
    queryKey: ['user-task-progress', userId, challengeId],
    queryFn: async () => {
      const { data, errors } = await amplifyClient.models.UserTaskProgress.list(
        {
          filter: {
            userId: { eq: userId },
            challengeId: { eq: challengeId },
          },
        },
      )

      throwIfErrors(errors)

      return data || []
    },
    staleTime: 30 * 1000,
    enabled,
  })
}

export function useDashboardTutorialTasks({
  challengeId,
  userId,
  userCountry,
}: {
  challengeId: string
  userId: string
  userCountry: string
}) {
  const { data: allUserTaskProgress } = useQuery({
    queryKey: ['user-task-progress-for-challenge', userId, challengeId],
    queryFn: async () => {
      const result = await amplifyClient.models.UserTaskProgress.list({
        filter: {
          userId: { eq: userId },
          challengeId: { eq: challengeId },
        },
        limit: AMPLIFY_LIST_LIMIT,
      })
      throwIfErrors(result.errors)
      return result.data
    },
    enabled: !!userId && !!challengeId,
    staleTime: 60 * 1000,
  })

  const allTaskCodes = allUserTaskProgress?.map((tp) => tp.taskCode) || []

  const { data: tutorialTasks = [] } = useQuery({
    queryKey: ['dashboard-tasks-content', allTaskCodes, userCountry],
    queryFn: async () => {
      if (allTaskCodes.length === 0) return []

      const results = await Promise.all(
        allTaskCodes.map(async (code: string) => {
          const { data, errors } = await amplifyClient.models.ContentTask.get({
            code,
            country: userCountry,
            tutorial: true,
          })
          if (errors || !data) return null
          return data
        }),
      )

      return results
        .filter((task) => task?.tutorial)
        .map((task) => ({
          ...task!,
          completed:
            allUserTaskProgress?.find((tp) => tp.taskCode === task!.code)
              ?.completed ?? false,
        }))
    },
    enabled: allTaskCodes.length > 0,
    staleTime: 60 * 1000,
  })

  return {
    tutorialTasks,
  }
}
