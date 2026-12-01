import { openChallengeLca } from '@/utils/lcaDialog'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import type { NodeTransitions, ValidationResult } from '@/types/challenge'
import type { UserQuizAttempt } from '@/types/userdata'

import { useAppContext } from '@/hooks/useAppContext'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import { extractChallengeImages } from '@/utils/extractChallengeImages'
import { showBadgeToasts } from '@/utils/showBadgeToasts'
import { safeJsonParse } from '@/utils/utils'

interface ChallengeImage {
  path: string
  url: string
  fileName: string
}

interface CompletedChallenge {
  challengeId: string
  challengeName: string
  completedAt: string
  category: string
}

interface QuizSummary {
  contentCode: string
  quizName: string
  totalAttempts: number
  bestScore: number
  lastAttempted: string
  passed: boolean
  attempts: Array<UserQuizAttempt>
  expectedStage: number | null
  nodeId: string | null
}

export function useChallengeProgress({
  challengeId,
  currentNodeId,
}: {
  challengeId: string
  currentNodeId: string
}) {
  const { t } = useTranslation('challenges')

  return useQuery({
    queryKey: ['challenge-progress', challengeId, currentNodeId],
    queryFn: async () => {
      const [{ data: challenge, errors: challengeErrors }, nodes] =
        await Promise.all([
          amplifyClient.models.Challenge.get({ id: challengeId }),
          listAll(amplifyClient.models.ChallengeNode.list, {
            filter: { challengeId: { eq: challengeId } },
          }),
        ])

      if (challengeErrors || !challenge) {
        throw new Error(t('failedFetchNodes'))
      }

      const nodeMap = new Map(nodes.map((node) => [node.id, node]))

      const getTransitionTargets = (nodeId: string): Array<string> => {
        const node = nodeMap.get(nodeId)
        if (!node) return []
        const transitions = safeJsonParse<NodeTransitions>(node.transitions, [])
        return transitions
          .map((t) => t.targetNodeId)
          .filter((id): id is string => !!id && nodeMap.has(id))
      }

      const shortestPath = (fromId: string, toId: string): number => {
        if (fromId === toId) return 0
        const queue: Array<[string, number]> = [[fromId, 0]]
        const visited = new Set<string>([fromId])

        while (queue.length > 0) {
          const [current, dist] = queue.shift()!
          for (const next of getTransitionTargets(current)) {
            if (next === toId) return dist + 1
            if (!visited.has(next)) {
              visited.add(next)
              queue.push([next, dist + 1])
            }
          }
        }
        return 0
      }

      const longestPathToEnd = (
        nodeId: string,
        visited = new Set<string>(),
      ): number => {
        if (visited.has(nodeId)) return 0
        visited.add(nodeId)

        const targets = getTransitionTargets(nodeId)
        if (targets.length === 0) return 0

        let longest = 0
        for (const next of targets) {
          longest = Math.max(
            longest,
            1 + longestPathToEnd(next, new Set(visited)),
          )
        }
        return longest
      }

      const stepsTaken = shortestPath(challenge.startNodeId, currentNodeId)
      const stepsRemaining = longestPathToEnd(currentNodeId)
      const totalPath = stepsTaken + stepsRemaining

      const percentage = totalPath > 0 ? (stepsTaken / totalPath) * 100 : 0

      return {
        currentProgress: stepsTaken,
        longestPath: totalPath,
        percentage: Math.min(percentage, 100),
      }
    },
    enabled: !!challengeId && !!currentNodeId,
    staleTime: 5 * 60 * 1000,
  })
}

export function useSecureChallengeProgression({
  challengeId,
  invalidateRouter = true,
}: {
  challengeId: string
  invalidateRouter?: boolean
}) {
  const { t } = useTranslation('challenges')
  const context = useAppContext()
  const queryClient = useQueryClient()
  const router = useRouter()

  const progressMutation = useMutation({
    mutationFn: async ({
      actionType,
      actionData,
    }: {
      actionType:
        | 'CONTINUE'
        | 'QUIZ_SUBMIT'
        | 'LCA_SUBMIT'
        | 'DIAGNOSTIC_CHOICE'
        | 'ARTICLE_CHOICE'
        | 'HABIT_SELECT'
        | 'HABIT_CHOICE'
        | 'GO_BACK'
        | 'CLEAR_PENDING_LCA'
        | 'DEFER_PENDING_LCA'
        | 'RESOLVE_LCA_NO_SAVINGS'
        | 'JUMP_TO_NODE'
      actionData?: Record<string, unknown>
    }) => {
      const result = await amplifyClient.mutations.progressChallenge({
        challengeId,
        actionType,
        actionData: JSON.stringify(actionData),
        country: context.userCountry,
      })
      if (result.errors?.length) throw new Error(result.errors[0].message)
      if (import.meta.env.DEV && actionType === 'CONTINUE') {
        const decision =
          safeJsonParse<{ showLcaPopup?: boolean; lcaRequestId?: string }>(
            result.data?.validationResult,
            {},
          ) ?? {}
        console.info('[CircleUp LCA: progression]', {
          challengeId,
          taskCompleted: actionData?.taskCompleted,
          isTutorial: actionData?.isTutorial,
          success: result.data?.success,
          error: result.data?.error,
          showLcaPopup: decision.showLcaPopup ?? false,
          lcaRequestId: decision.lcaRequestId ?? null,
        })
      }
      return result.data
    },
    onSuccess: (data, variables) => {
      if (data?.success) {
        const parsed =
          safeJsonParse<{ newBadges?: unknown }>(data.validationResult, {}) ??
          {}
        showBadgeToasts(parsed.newBadges)
        for (const key of [
          'challenge-panel',
          'challenge-requirements',
          'challengeTasks',
          'user-task-progress-for-challenge',
          'challengeQuizzes',
          'challenge-group-task-summary',
          'lcaEntriesByChallenge',
          'challenge-habit',
          'all-user-habits',
          'user-habit-progress',
          'habit-savings',
          'lcaCategories',
          'lcaChallengesByCategory',
          'userProfile',
          'habit-overview',
        ]) {
          void queryClient.invalidateQueries({ queryKey: [key] })
        }

        if (data.completed) {
          queryClient.invalidateQueries({
            queryKey: ['challengeState'],
          })
          queryClient.invalidateQueries({
            queryKey: ['completedChallenges', context.userId],
          })
        } else {
          queryClient.invalidateQueries({
            queryKey: ['challengeState', context.userId, challengeId],
          })
        }

        if (invalidateRouter && variables.actionType !== 'QUIZ_SUBMIT') {
          router.invalidate()
        }
      } else {
        if (
          data?.error === 'habit_lca_pending' ||
          data?.error === 'habit_occurrences_pending'
        ) {
          toast.info(
            t(
              data.error === 'habit_occurrences_pending'
                ? 'habitOccurrencesPending'
                : 'habitLcaPending',
            ),
          )
          openChallengeLca({
            challengeId,
            requestId:
              typeof variables.actionData?.lcaRequestId === 'string'
                ? variables.actionData.lcaRequestId
                : undefined,
          })
          return
        }
        if (data?.error === 'habit_check_in_required') {
          const metadata = safeJsonParse<any>(data.validationResult, {})
          toast.info(t('selectHabitOccurrence'))
          openChallengeLca({ challengeId, requestId: metadata.lcaRequestId })
          return
        }
        if (data?.error === 'tasks_incomplete') {
          void queryClient.invalidateQueries({
            queryKey: ['challenge-requirements', context.userId, challengeId],
          })
          void queryClient.invalidateQueries({ queryKey: ['challenge-panel'] })
          window.dispatchEvent(
            new CustomEvent('circleup:challenge-stage-blocked', {
              detail: { challengeId },
            }),
          )
          toast.info(t('completeAllTasksBeforeContinuing'))
          return
        }
        toast.error(t('progressionError'), {
          description: data?.error,
        })
      }
    },
    onError: (e) => {
      console.log(e)
      toast.error(t('progressionError'), {
        description: e.message,
      })
    },
  })

  return {
    validationResult: safeJsonParse<ValidationResult>(
      progressMutation.data?.validationResult,
      { valid: false, canProgress: false, metadata: { score: 0 } },
    ),
    completed: progressMutation.data?.completed || false,
    progressChallenge: progressMutation.mutate,
    progressChallengeAsync: progressMutation.mutateAsync,
    isLoading: progressMutation.isPending,
    isError: progressMutation.isError,
    error: progressMutation.error,
  }
}

export function useChallengeImages(
  userId: string,
  challengeId: string | null,
  enabled = true,
) {
  return useQuery<Array<ChallengeImage>>({
    queryKey: ['challengeImages', userId, challengeId],
    queryFn: async () => {
      if (!challengeId) return []
      return extractChallengeImages(userId, challengeId)
    },
    enabled: enabled && !!challengeId,
    staleTime: 5 * 60 * 1000,
  })
}

export function useChallengeQuizzes({
  userId,
  challengeId,
  userCountry,
  enabled = true,
}: {
  userId: string
  challengeId: string
  userCountry: string
  enabled?: boolean
}) {
  return useQuery({
    queryKey: ['challengeQuizzes', userId, challengeId],
    queryFn: async () => {
      const { data: userChallengeData } =
        await amplifyClient.models.UserChallengeData.get({
          userId: userId,
          challengeId: challengeId,
        })

      if (!userChallengeData) {
        return {
          quizzes: [],
          totalQuizzes: 0,
        }
      }

      const quizAttempts = safeJsonParse<Array<UserQuizAttempt>>(
        userChallengeData.quizAttempts,
        [],
      )

      const attemptsByContentCode = quizAttempts?.reduce(
        (acc, attempt) => {
          if (!attempt.contentCode) return acc
          if (!acc[attempt.contentCode]) {
            acc[attempt.contentCode] = []
          }
          acc[attempt.contentCode].push(attempt)
          return acc
        },
        {} as Record<string, Array<UserQuizAttempt>>,
      )

      const quizSummaries = await Promise.all(
        Object.entries(attemptsByContentCode).map(
          async ([contentCode, attempts]) => {
            const nodeId = attempts[0]?.nodeId || null

            const [contentQuizResult, nodeResult] = await Promise.all([
              amplifyClient.models.ContentQuiz.get({
                code: contentCode,
                country: userCountry,
              }),
              nodeId
                ? amplifyClient.models.ChallengeNode.get({ id: nodeId })
                : Promise.resolve({ data: null }),
            ])

            const contentQuiz = contentQuizResult.data
            const node = nodeResult.data

            const sortedAttempts = attempts.sort(
              (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
            )

            const bestScore = Math.max(...attempts.map((a) => a.score))
            const passingScore = contentQuiz?.passingScore || 80
            const passed = bestScore >= passingScore

            return {
              contentCode,
              quizName: contentQuiz?.headerTitle || contentCode,
              totalAttempts: attempts.length,
              bestScore,
              lastAttempted: sortedAttempts[0].date,
              passed,
              attempts: sortedAttempts,
              expectedStage: node?.expectedStage ?? null,
              nodeId,
            } as QuizSummary
          },
        ),
      )

      return {
        quizzes: quizSummaries,
        totalQuizzes: quizSummaries.length,
      }
    },
    enabled: enabled && !!userId && !!challengeId && !!userCountry,
    staleTime: 60 * 1000,
  })
}

export function useCompletedChallenges(userId: string, enabled = true) {
  return useQuery<Array<CompletedChallenge>>({
    queryKey: ['completedChallenges', userId],
    queryFn: async () => {
      const userChallengeDataList = await listAll(
        amplifyClient.models.UserChallengeData.list,
        { filter: { userId: { eq: userId } } },
      )

      const completedChallenges: Array<CompletedChallenge> = []

      for (const userChallengeData of userChallengeDataList.filter(
        (d) => !!d.completedAt,
      )) {
        const challengeResult = await userChallengeData.challenge()

        if (challengeResult.data) {
          completedChallenges.push({
            challengeId: userChallengeData.challengeId,
            challengeName: challengeResult.data.title,
            completedAt: userChallengeData.completedAt,
            category: challengeResult.data.category,
          })
        }
      }

      completedChallenges.sort(
        (a, b) =>
          new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
      )

      return completedChallenges
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  })
}

export function useChallengeHabit({
  userId,
  challengeId,
  enabled = true,
}: {
  userId: string
  challengeId: string
  enabled?: boolean
}) {
  return useQuery({
    queryKey: ['challenge-habit', userId, challengeId],
    queryFn: async () => {
      const { data: userChallengeData, errors } =
        await amplifyClient.models.UserChallengeData.get({
          userId,
          challengeId,
        })

      if (errors) {
        throw new Error(errors[0].message)
      }

      if (!userChallengeData?.selectedHabitId) {
        return null
      }

      const habits = await listAll(amplifyClient.models.Habit.list, {
        filter: { id: { eq: userChallengeData.selectedHabitId } },
      })

      if (!habits[0]) return null
      const link = await amplifyClient.models.ChallengeHabit.get({
        challengeId,
        habitId: userChallengeData.selectedHabitId,
      })
      if (link.errors?.length) throw new Error(link.errors[0].message)
      return {
        ...habits[0],
        requiredCompletions: link.data?.requiredCompletions ?? 0,
      }
    },
    staleTime: 60 * 1000,
    enabled,
  })
}

export function useChallengeHabits(
  challengeId: string,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ['challenge-habits', challengeId],
    queryFn: async () => {
      const challengeHabits = await listAll(
        amplifyClient.models.ChallengeHabit.list,
        { filter: { challengeId: { eq: challengeId } } },
      )

      const enriched = await Promise.all(
        challengeHabits.map(async (ch) => {
          const { data: habit } = await amplifyClient.models.Habit.get({
            id: ch.habitId,
          })

          return {
            habitId: ch.habitId,
            habitTitle: habit?.title || 'Unknown Habit',
            habitDescription: habit?.description || '',
            requiredCompletions: ch.requiredCompletions,
            secondsBetweenCheckIn: habit?.secondsBetweenCheckIn || 86400,
          }
        }),
      )

      return enriched
    },
    enabled: options?.enabled != false && !!challengeId,
    staleTime: 0,
    gcTime: 0,
  })
}
