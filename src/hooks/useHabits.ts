import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schema } from '@/amplify/data/resource'
import { amplifyClient } from '@/utils/amplifyClient'
import { throwIfErrors } from '@/utils/amplifyUtils'
import { AMPLIFY_LIST_LIMIT } from '@/constants/amplify'
import { showBadgeToasts } from '@/utils/showBadgeToasts'

type Habit = Schema['Habit']['type']
type CreateHabitInput = Schema['Habit']['createType']
type UpdateHabitInput = Schema['Habit']['updateType']
type UserHabitProgress = Schema['UserHabitProgress']['type']

export interface HabitWithProgress extends Habit {
  progress?: UserHabitProgress | null
}

export function useHabit(id: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['habit', id],
    queryFn: async () => {
      const result = await amplifyClient.models.Habit.get({
        id,
      })
      throwIfErrors(result.errors)
      return result.data
    },
    enabled: options?.enabled !== undefined ? options.enabled : !!id,
  })
}

export function useAllHabits(country?: string) {
  return useQuery({
    queryKey: country ? ['habits', country] : ['habits-all'],
    queryFn: async () => {
      const result = country
        ? await amplifyClient.models.Habit.list({
            filter: { country: { eq: country } },
            limit: AMPLIFY_LIST_LIMIT,
          })
        : await amplifyClient.models.Habit.list({
            limit: AMPLIFY_LIST_LIMIT,
          })
      throwIfErrors(result.errors)
      return result.data
    },
  })
}

export function useCreateHabit() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: CreateHabitInput) => {
      const result = await amplifyClient.models.Habit.create(data)
      throwIfErrors(result.errors)
      return result.data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['habits', variables.country],
      })
      queryClient.invalidateQueries({
        queryKey: ['habits-all'],
      })
    },
  })
}

export function useUpdateHabit() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: UpdateHabitInput) => {
      const result = await amplifyClient.models.Habit.update(data)
      throwIfErrors(result.errors)
      return result.data
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['habit', variables.id],
      })
      if (data?.country) {
        queryClient.invalidateQueries({
          queryKey: ['habits', data.country],
        })
      }
      queryClient.invalidateQueries({
        queryKey: ['habits-all'],
      })
    },
  })
}

export function useDeleteHabit() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: { id: string; country?: string }) => {
      const result = await amplifyClient.models.Habit.delete({ id: data.id })
      throwIfErrors(result.errors)
      return result.data
    },
    onSuccess: (_, variables) => {
      if (variables.country) {
        queryClient.invalidateQueries({
          queryKey: ['habits', variables.country],
        })
      }
      queryClient.invalidateQueries({
        queryKey: ['habits-all'],
      })
    },
  })
}

export function useUserHabitProgress({
  userId,
  habitId,
  enabled = true,
}: {
  userId: string
  habitId: string
  enabled?: boolean
}) {
  return useQuery({
    queryKey: ['user-habit-progress', userId, habitId],
    queryFn: async () => {
      const { data, errors } = await amplifyClient.models.UserHabitProgress.get(
        {
          userId,
          habitId,
        },
      )

      throwIfErrors(errors)
      return data
    },
    enabled: enabled && !!userId && !!habitId,
    staleTime: 30 * 1000,
  })
}

export function useCheckInHabit() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      habitId,
      requestId,
    }: {
      habitId: string
      userId: string
      requestId?: string
    }) => {
      const { data, errors } = await amplifyClient.mutations.checkInHabit({
        habitId,
        requestId,
      })

      if (errors || !data?.success) {
        throw new Error(data?.error || 'Check-in failed')
      }

      return data
    },
    onSuccess: async (data, variables) => {
      showBadgeToasts(data?.newBadges)
      await Promise.all(
        [
          'habit-challenge-slots',
          'habit-savings',
          'challenge-lca-tasks',
          'challengeState',
          'challengeTasks',
          'lcaEntriesByChallenge',
          'lcaCategories',
          'lcaChallengesByCategory',
          'challenge-requirements',
        ].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      )
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['habit-history', variables.userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['habit-overview', variables.userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['user-habit-progress', variables.userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['all-user-habits', variables.userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['challenge-panel', variables.userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['challenge-habit', variables.userId],
        }),
      ])
    },
  })
}

export function useCommitToHabit() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      userId,
      habitId,
      customSecondsBetweenCheckIn,
    }: {
      userId: string
      habitId: string
      customSecondsBetweenCheckIn: number
    }) => {
      const { data, errors } =
        await amplifyClient.models.UserHabitProgress.create({
          userId,
          habitId,
          totalCompletions: 0,
          currentStreak: 0,
          customSecondsBetweenCheckIn,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
      throwIfErrors(errors)
      return data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['all-user-habits', variables.userId],
      })
      queryClient.invalidateQueries({
        queryKey: ['user-habit-progress', variables.userId],
      })
    },
  })
}

export function useUpdateHabitInterval() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      userId,
      habitId,
      customSecondsBetweenCheckIn,
    }: {
      userId: string
      habitId: string
      customSecondsBetweenCheckIn: number
    }) => {
      const { data: existingProgress, errors: getErrors } =
        await amplifyClient.models.UserHabitProgress.get({
          userId,
          habitId,
        })

      if (getErrors) {
        throw new Error(getErrors[0].message)
      }

      if (!existingProgress) {
        throw new Error('Habit progress record not found')
      }

      const { data, errors } =
        await amplifyClient.models.UserHabitProgress.update({
          userId,
          habitId,
          customSecondsBetweenCheckIn,
          updatedAt: new Date().toISOString(),
        })

      if (errors) {
        console.error('Update errors:', errors)
        throw new Error(errors[0].message)
      }

      if (!data) {
        throw new Error('Update returned no data')
      }

      return data
    },
    onSuccess: (data, variables) => {
      queryClient.setQueryData(
        ['user-habit-progress', variables.userId, variables.habitId],
        data,
      )
      queryClient.invalidateQueries({
        queryKey: ['all-user-habits', variables.userId],
      })
      queryClient.invalidateQueries({
        queryKey: ['all-user-habits'],
      })
    },
  })
}

export function useAllUserHabits(userId: string, country?: string) {
  return useQuery({
    queryKey: ['all-user-habits', userId, country],
    queryFn: async () => {
      const { data: habits, errors: habitErrors } =
        await amplifyClient.models.Habit.list({
          filter: country ? { country: { eq: country } } : undefined,
          limit: AMPLIFY_LIST_LIMIT,
        })

      throwIfErrors(habitErrors)
      const { data: progressList, errors: progressErrors } =
        await amplifyClient.models.UserHabitProgress.list({
          filter: { userId: { eq: userId } },
          limit: AMPLIFY_LIST_LIMIT,
        })

      throwIfErrors(progressErrors)
      const habitsWithProgress: Array<HabitWithProgress> = habits.map(
        (habit) => ({
          ...habit,
          progress: progressList?.find((p) => p.habitId === habit.id),
        }),
      )

      return habitsWithProgress
    },
    staleTime: 60 * 1000,
    enabled: !!userId,
  })
}
