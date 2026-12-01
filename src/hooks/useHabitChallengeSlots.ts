import { useAppContext } from './useAppContext'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { amplifyClient } from '@/utils/amplifyClient'
import { safeJsonParse } from '@/utils/utils'
import { throwIfErrors } from '@/utils/amplifyUtils'
import type { SavingsReport } from './useHabitSavings'

export interface HabitSlotContext {
  legacy: boolean
  challengeId: string
  habitId: string
  habitTitle: string
  title?: string
  required: number
  completed: number
  version: number
  locked: boolean
  changed: boolean
  slots: Array<{
    index: number
    checkInId: string | null
    manual: boolean
    report: SavingsReport | null
  }>
  checkIns: Array<{
    id: string
    occurredAt: string
    status: string
    version: number
    eligible: boolean
  }>
  tasks: any[]
}
const refreshKeys = [
  'habit-savings',
  'habit-challenge-slots',
  'habit-overview',
  'lcaEntriesByChallenge',
  'lcaCategories',
  'lcaChallengesByCategory',
  'challenge-lca-tasks',
  'challengeTasks',
  'challengeState',
  'challenge-panel',
  'challenge-requirements',
  'user-task-progress-for-challenge',
  'challenge-group-task-summary',
]
function notify(context: HabitSlotContext) {
  window.dispatchEvent(
    new CustomEvent('circleup:habit-slots-synced', { detail: context }),
  )
}
export function useHabitChallengeSlots(challengeId: string, enabled = true) {
  const client = useQueryClient()
  const { userId } = useAppContext()
  return useQuery<HabitSlotContext>({
    queryKey: ['habit-challenge-slots', userId, challengeId],
    enabled: enabled && !!userId && !!challengeId,
    staleTime: 0,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const result = await amplifyClient.mutations.syncHabitChallenge({
        challengeId,
      })
      throwIfErrors(result.errors)
      if (!result.data?.success)
        throw new Error(
          result.data?.error || 'Could not load challenge habit progress',
        )
      const context = safeJsonParse<HabitSlotContext>(
        result.data.context,
        null as any,
      )
      if (!context) throw new Error('Missing habit progress')
      notify(context)
      if (context.changed)
        for (const key of refreshKeys.filter(
          (key) => key !== 'habit-challenge-slots' && key !== 'habit-savings',
        ))
          void client.invalidateQueries({ queryKey: [key] })
      return context
    },
  })
}
export function useUpdateHabitChallengeSlot() {
  const client = useQueryClient()
  const { userId } = useAppContext()
  return useMutation({
    mutationFn: async (input: {
      challengeId: string
      slotIndex: number
      checkInId?: string | null
      expectedVersion: number
      expectedReportVersion?: number
    }) => {
      const result =
        await amplifyClient.mutations.updateHabitChallengeSlot(input)
      throwIfErrors(result.errors)
      if (!result.data?.success)
        throw new Error(
          result.data?.error || 'Could not update habit occurrence',
        )
      return safeJsonParse<HabitSlotContext>(result.data.context, null as any)
    },
    onSuccess: async (context) => {
      notify(context)
      client.setQueryData(
        ['habit-challenge-slots', userId, context.challengeId],
        context,
      )
      await Promise.all(
        refreshKeys.map((key) => client.invalidateQueries({ queryKey: [key] })),
      )
    },
  })
}
