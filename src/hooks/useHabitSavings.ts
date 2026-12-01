import {
  parseSlots,
  slotCheckInIds,
} from '../../amplify/shared/habit-slot-policy'
import { reportLinksForChallenge } from '@/utils/habitReportLinks'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll, throwIfErrors } from '@/utils/amplifyUtils'
import { safeJsonParse } from '@/utils/utils'

export interface SavingsReport {
  id: string
  habitId: string
  occurredAt: string
  entries: any[]
  status: 'UNREPORTED' | 'REPORTED' | 'NONE'
  domain: string
  version: number
}
export interface SavingsContext {
  report: SavingsReport
  slotContext?: any
  memberships?: any[]
  linked?: boolean
  linkedCheckInId?: string | null
  selectionLocked?: boolean
  tutorial?: boolean
  needsCheckIn?: boolean
  habitId?: string | null
  checkIns?: Array<Pick<SavingsReport, 'id' | 'occurredAt' | 'status'>>
  source?: { title?: string; guidance?: string }
  habitTitle: string
  locked: boolean
  domainLocked: boolean
  forcedDomain: string
  challenges: Array<{ id: string; title: string; domain: string }>
  templates: Array<{ domain: string; categoryOptions: any[]; products: any[] }>
  previous: SavingsReport[]
}
export type SavingsContextInput = {
  checkInId?: string
  habitId?: string
  challengeId?: string
  lcaRequestId?: string
}
export function useHabitSavingsContext(
  input: SavingsContextInput,
  enabled = true,
) {
  return useQuery<SavingsContext | null>({
    queryKey: ['habit-savings', input],
    enabled:
      enabled &&
      !!(
        input.checkInId ||
        input.habitId ||
        (input.challengeId && input.lcaRequestId)
      ),
    staleTime: 0,
    queryFn: async () => {
      const result = await amplifyClient.queries.habitSavingsContext(input)
      throwIfErrors(result.errors)
      if (!result.data?.success)
        throw new Error(result.data?.error || 'Could not load check-in savings')
      return safeJsonParse(result.data.context, null) as SavingsContext | null
    },
  })
}
export const savingsQueryKeys = [
  'habit-savings',
  'habit-challenge-slots',
  'habit-history',
  'habit-overview',
  'lcaEntriesByChallenge',
  'lcaCategories',
  'lcaChallengesByCategory',
  'userProfile',
  'user-badges',
]
export function useSaveHabitSavings() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      checkInId: string
      domain: string
      status: string
      entries: any[]
      expectedVersion: number
    }) => {
      const result = await amplifyClient.mutations.saveHabitSavings({
        ...input,
        entries: JSON.stringify(input.entries),
      })
      throwIfErrors(result.errors)
      if (!result.data?.success)
        throw new Error(result.data?.error || 'Could not save check-in savings')
      return safeJsonParse(result.data.report, null) as SavingsReport
    },
    onSuccess: async () => {
      await Promise.all(
        savingsQueryKeys.map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      )
    },
  })
}
export async function linkedSavings(userId: string, challengeId: string) {
  const [links, history, progress] = await Promise.all([
    listAll<any>(amplifyClient.models.HabitSavingsLink.list, {
      filter: { userId: { eq: userId }, challengeId: { eq: challengeId } },
      limit: 250,
    }),
    listAll<any>(amplifyClient.models.HabitCheckIn.list, {
      filter: { userId: { eq: userId } },
      limit: 250,
    }),
    amplifyClient.models.UserChallengeData.get({ userId, challengeId }),
  ])
  throwIfErrors(progress.errors)
  const related = history.filter((event) =>
    reportLinksForChallenge(progress.data, event, links),
  )
  return Promise.all(
    [
      ...new Set([
        ...related.map((event) => event.id as string),
        ...slotCheckInIds(progress.data),
      ]),
    ].map(async (id) => {
      const result = await amplifyClient.models.HabitCheckIn.get({ id })
      throwIfErrors(result.errors)
      const event = result.data
      if (!event || event.userId !== userId)
        throw new Error('Linked savings not found')
      return {
        id,
        habitShared: !!parseSlots(progress.data?.habitSlots),
        requestIds: links
          .filter(
            (link) =>
              link.checkInId === id &&
              (link.confirmedByUser === true ||
                (progress.data?.lcaFinalizedAt &&
                  progress.data.explicitHabitLinks !== true)),
          )
          .map((link) => link.requestId as string),
        habitId: event.habitId,
        occurredAt: event.occurredAt,
        entries: safeJsonParse<any[]>(event.savingsEntries, []).map(
          (entry) => ({
            ...entry,
            domain: entry.domain || event.savingsDomain,
          }),
        ),
        status: event.savingsStatus || 'UNREPORTED',
        domain: event.savingsDomain,
      }
    }),
  )
}
export function useLinkedHabitSavings(userId: string, challengeId: string) {
  return useQuery({
    queryKey: ['habit-savings', 'challenge', userId, challengeId],
    queryFn: () => linkedSavings(userId, challengeId),
    enabled: !!userId && !!challengeId,
  })
}

export function useSelectTutorialCheckIn() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      challengeId: string
      requestId: string
      checkInId: string
      expectedVersion: number
      expectedCheckInId?: string | null
    }) => {
      const result = await amplifyClient.mutations.selectTutorialCheckIn(input)
      throwIfErrors(result.errors)
      if (!result.data?.success)
        throw new Error(result.data?.error || 'Could not select occurrence')
      return safeJsonParse<any>(result.data.selection, {})
    },
    onSuccess: async (selection) => {
      window.dispatchEvent(
        new CustomEvent('circleup:tutorial-selected', { detail: selection }),
      )
      await Promise.all(
        [
          ...savingsQueryKeys,
          'challenge-lca-tasks',
          'challengeState',
          'challenge-panel',
          'challenge-requirements',
          'challengeTasks',
          'user-task-progress-for-challenge',
          'challenge-group-task-summary',
        ].map((key) => client.invalidateQueries({ queryKey: [key] })),
      )
    },
  })
}
