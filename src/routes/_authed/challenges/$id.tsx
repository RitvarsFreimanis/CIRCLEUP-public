import { ChallengeLcaDialogHost } from '@/components/organisms/ChallengeLcaDialog'
import { openChallengeLca } from '@/utils/lcaDialog'
import { useEffect, useState } from 'react'
import {
  Outlet,
  createFileRoute,
  redirect,
  useLocation,
  useRouter,
} from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { ChallengeNodeType, NodeTransitions } from '@/types/challenge'
import type { LCAEntry, UserQuizAttempt } from '@/types/userdata'
import i18n from '@/i18n/config'
import { Header } from '@/components/organisms/Header'
import { ChallengeFlowShell } from '@/components/organisms/ChallengeFlowShell'
import { StageContent } from '@/components/organisms/StageContent'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { amplifyClient } from '@/utils/amplifyClient'
import { safeJsonParse } from '@/utils/utils'
import { LcaPopup } from '@/components/organisms/LcaPopup'
import {
  ChallengeRouteDataProvider,
  useChallengeRouteData,
} from '@/components/organisms/ChallengeRouteData'
import type {
  ChallengeLoaderData,
  LcaRequest,
} from '@/types/challengeRouteData'
export type { LcaRequest } from '@/types/challengeRouteData'

const LCA_REMINDER_DELAY = 4 * 60 * 60 * 1000

function reminderStorageKey(
  userId: string,
  challengeId: string,
  requestId: string,
) {
  return `circleup:lca-snooze:${userId}:${challengeId}:${requestId}`
}

function reminderIsDue(key: string) {
  try {
    const until = Number(localStorage.getItem(key) || '0')
    return !Number.isFinite(until) || Date.now() >= until
  } catch {
    return true
  }
}

function snoozeReminder(key: string) {
  try {
    localStorage.setItem(key, String(Date.now() + LCA_REMINDER_DELAY))
  } catch {
    // The popup can still be dismissed when browser storage is unavailable.
  }
}

export const Route = createFileRoute('/_authed/challenges/$id')({
  pendingComponent: PendingComponent,
  staleTime: 0,
  loader: async ({
    params,
    context,
    location,
  }): Promise<ChallengeLoaderData> => {
    try {
      const { data: userChallengeData } =
        await amplifyClient.models.UserChallengeData.get({
          userId: context.userId,
          challengeId: params.id,
        })
      const { data: challengeData } = await amplifyClient.models.Challenge.get({
        id: params.id,
      })
      if (!userChallengeData || !challengeData) {
        throw new Error("Couldn't find challenge")
      }

      const outstandingLcaRequests = safeJsonParse<LcaRequest[]>(
        userChallengeData.deferredLcaRequests,
        [],
      )
      if (!Array.isArray(outstandingLcaRequests)) {
        throw new Error('Invalid outstanding LCA requests')
      }

      const onLca =
        location.pathname.endsWith('/lca') ||
        location.pathname.endsWith('/lca/')
      const requestedLcaId = new URL(
        location.href,
        'https://app.circle-up.eu',
      ).searchParams.get('lcaRequestId')
      const isDeferredLcaRoute =
        onLca &&
        !!requestedLcaId &&
        outstandingLcaRequests.some((request) => request.id === requestedLcaId)

      if (onLca && requestedLcaId && !isDeferredLcaRoute) {
        throw redirect({
          to: '/challenges/$id',
          params: { id: params.id },
        })
      }
      const isCompleted =
        !userChallengeData.active && !!userChallengeData.completedAt
      const isWaitingForHabit = !!userChallengeData.waitingForHabitCompletion
      const readOnly = isCompleted || isWaitingForHabit
      if (readOnly) {
        const onDashboard = location.pathname.includes('/dashboard')
        if (isWaitingForHabit && onDashboard) {
          if (challengeData && userChallengeData.selectedHabitId) {
            const result = await amplifyClient.mutations.syncHabitChallenge({
              challengeId: params.id,
            })
            const progress =
              result.data?.success && !result.errors?.length
                ? safeJsonParse<{ required: number; completed: number } | null>(
                    result.data.context,
                    null,
                  )
                : null
            const remaining = progress
              ? Math.max(0, progress.required - progress.completed)
              : 0
            if (remaining > 0) {
              toast.info(
                i18n.t('challenges:completeHabitMoreTimes', { remaining }),
              )
            }
          }
        }
        if (!onDashboard) {
          const onStoryPrompt = location.pathname.includes('/story-prompt')
          if (userChallengeData.pendingLca && !onLca) {
            throw redirect({
              to: '/challenges/$id/lca',
              params: { id: params.id },
              search: {
                context: userChallengeData.pendingLcaContext || 'task',
              },
            })
          }
          if (
            userChallengeData.pendingStoryPrompt &&
            !onStoryPrompt &&
            !isDeferredLcaRoute
          ) {
            throw redirect({
              to: '/challenges/$id/story-prompt',
              params: { id: params.id },
            })
          }
          const onPendingRoute =
            isDeferredLcaRoute ||
            (userChallengeData.pendingLca && onLca) ||
            (userChallengeData.pendingStoryPrompt && onStoryPrompt)
          if (!onPendingRoute) {
            throw redirect({
              to: isWaitingForHabit
                ? '/challenges/$id/dashboard/tutorial'
                : '/challenges/$id/dashboard',
              params: { id: params.id },
            })
          }
        }
        const { data: currentNode } = await userChallengeData.currentNode()
        if (!currentNode?.type)
          throw new Error("Couldn't determine current node type")
        return {
          challengeTitle: challengeData.title,
          outstandingLcaRequests,
          country: context.userCountry,
          userChallengeData: {
            ...userChallengeData,
            lcaResponses: safeJsonParse<Array<LCAEntry>>(
              userChallengeData.lcaResponses,
              [],
            ),
            quizAttempts: safeJsonParse<Array<UserQuizAttempt>>(
              userChallengeData.quizAttempts,
              [],
            ),
          },
          currentNode: {
            ...currentNode,
            transitions: safeJsonParse<NodeTransitions>(
              currentNode.transitions,
              [],
            ),
          },
          canGoBack: false,
          readOnly: true,
        }
      }
      if (
        userChallengeData.pendingLca &&
        !location.pathname.includes('/lca') &&
        !location.pathname.endsWith('/dashboard/impact')
      ) {
        throw redirect({
          to: '/challenges/$id/lca',
          params: { id: params.id },
          search: {
            context: userChallengeData.pendingLcaContext || 'task',
          },
        })
      }
      if (
        userChallengeData.pendingNarrative &&
        !location.pathname.includes('/narrative') &&
        !isDeferredLcaRoute
      ) {
        throw redirect({
          to: '/challenges/$id/narrative',
          params: { id: params.id },
        })
      }
      if (
        userChallengeData.pendingStoryPrompt &&
        !location.pathname.includes('/story-prompt') &&
        !isDeferredLcaRoute
      ) {
        throw redirect({
          to: '/challenges/$id/story-prompt',
          params: { id: params.id },
        })
      }
      if (
        !userChallengeData.active &&
        !userChallengeData.pendingLca &&
        !userChallengeData.pendingStoryPrompt &&
        !isDeferredLcaRoute
      ) {
        toast.error(i18n.t('challenges:notActive'))
        throw redirect({
          to: '/challenges',
        })
      }
      const { data: currentNode } = await userChallengeData.currentNode()
      const nodeTypeRouteMap: Record<ChallengeNodeType, string> = {
        article: '/challenges/$id/nodes/article',
        task: '/challenges/$id/nodes/task',
        quiz: '/challenges/$id/nodes/quiz',
        diagnostic_quiz: '/challenges/$id/nodes/diagnostic',
        map: '/challenges/$id/nodes/map',
        ile: '/challenges/$id/nodes/ile',
        habit_selection: '/challenges/$id/nodes/habit-selection',
        commitment: '/challenges/$id/nodes/commitment',
      }
      if (!currentNode?.type)
        throw new Error("Couldn't determine current node type")
      if (
        !location.pathname.includes('/dashboard') &&
        !userChallengeData.pendingLca &&
        !userChallengeData.pendingStoryPrompt &&
        !userChallengeData.pendingNarrative &&
        !isDeferredLcaRoute
      ) {
        const expectedRoute = nodeTypeRouteMap[currentNode.type]
        if (expectedRoute) {
          const expectedPath = expectedRoute.replace('$id', params.id)
          const normalizedCurrentPath = location.pathname.replace(/\/+$/, '')
          const normalizedExpectedPath = expectedPath.replace(/\/+$/, '')
          const isOnExpectedRouteOrChild =
            normalizedCurrentPath === normalizedExpectedPath ||
            normalizedCurrentPath.startsWith(normalizedExpectedPath + '/')
          if (!isOnExpectedRouteOrChild) {
            throw redirect({
              to: expectedRoute,
              params: { id: params.id },
            })
          }
        }
      }
      let canGoBack = false
      if (currentNode.previousNodeId) {
        const { data: previousNode } =
          await amplifyClient.models.ChallengeNode.get({
            id: currentNode.previousNodeId,
          })
        if (previousNode) {
          const previousNodeTransitions = safeJsonParse<NodeTransitions>(
            previousNode.transitions,
            [],
          )
          const transitionToCurrentNode = (previousNodeTransitions ?? []).find(
            (t) => t.targetNodeId === currentNode.id,
          )
          canGoBack = transitionToCurrentNode?.allowBackNavigation ?? false
        }
      }
      return {
        challengeTitle: challengeData.title,
        outstandingLcaRequests,
        country: context.userCountry,
        userChallengeData: {
          ...userChallengeData,
          lcaResponses: safeJsonParse<Array<LCAEntry>>(
            userChallengeData.lcaResponses,
            [],
          ),
          quizAttempts: safeJsonParse<Array<UserQuizAttempt>>(
            userChallengeData.quizAttempts,
            [],
          ),
        },
        currentNode: {
          ...currentNode,
          transitions: safeJsonParse<NodeTransitions>(
            currentNode.transitions,
            [],
          ),
        },
        canGoBack,
        readOnly: false,
      }
    } catch (e) {
      if (
        (e as any)?.isRedirect ||
        [301, 302, 303, 307, 308].includes((e as any)?.status)
      )
        throw e
      const errorMsg = String(e)
      if (errorMsg.includes("Couldn't find challenge")) {
        toast.error(i18n.t('challenges:notFound'))
      } else if (errorMsg.includes("Couldn't determine")) {
        toast.error(i18n.t('challenges:couldNotDetermineNodeType'))
      } else {
        toast.error(i18n.t('challenges:somethingWentWrong'), {
          description: errorMsg,
        })
      }
      throw redirect({
        to: '/challenges',
      })
    }
  },
  component: RouteComponent,
})
function PendingComponent() {
  const { t } = useTranslation('common')
  return (
    <StageContent>
      <Header title={t('loading')} className="border-x" sticky />
      <StageContent.Content className="pt-4 md:pt-8 flex justify-center">
        <LoadingSpinner />
      </StageContent.Content>
    </StageContent>
  )
}
function ChallengeLcaReminder() {
  const { id } = Route.useParams()
  const {
    challengeTitle,
    outstandingLcaRequests,
    userChallengeData,
    currentNode,
    country,
  } = useChallengeRouteData()
  const location = useLocation()
  const router = useRouter()
  const { t } = useTranslation('forms')
  const [editorOpen, setEditorOpen] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<LcaRequest | null>(
    null,
  )
  const [busy, setBusy] = useState(false)
  const [dismissedRequestIds, setDismissedRequestIds] = useState<string[]>([])
  const [continuedTaskIds, setContinuedTaskIds] = useState<string[]>([])

  useEffect(() => {
    const listener = (event: Event) => {
      const detail = (
        event as CustomEvent<{ challengeId: string; open: boolean }>
      ).detail
      if (detail?.challengeId === id) {
        setEditorOpen(detail.open)
        if (detail.open) setSelectedRequest(null)
      }
    }
    window.addEventListener('circleup:lca-editor-state', listener)
    return () =>
      window.removeEventListener('circleup:lca-editor-state', listener)
  }, [id])
  const userId = userChallengeData.userId
  const blockedRoute = [
    '/lca',
    '/narrative',
    '/story-prompt',
    '/dashboard/impact',
  ].some((part) => location.pathname.includes(part))

  const onSourceTaskScreen =
    location.pathname.replace(/\/+$/, '').endsWith('/nodes/task') &&
    currentNode.type === 'task'

  useEffect(() => {
    const continued = (event: Event) => {
      const item = (
        event as CustomEvent<{ challengeId: string; nodeId: string }>
      ).detail
      if (item?.challengeId === id)
        setContinuedTaskIds((previous) =>
          previous.includes(item.nodeId)
            ? previous
            : [...previous, item.nodeId],
        )
    }
    window.addEventListener('circleup:task-continue-finished', continued)
    return () =>
      window.removeEventListener('circleup:task-continue-finished', continued)
  }, [id])

  useEffect(() => {
    if (import.meta.env.DEV) {
      console.info('[CircleUp LCA: saved requests]', {
        challengeId: id,
        pendingCount: outstandingLcaRequests.length,
        blockedRoute,
        requests: outstandingLcaRequests.map((request) => ({
          id: request.id,
          due: reminderIsDue(reminderStorageKey(userId, id, request.id)),
          dismissedThisVisit: dismissedRequestIds.includes(request.id),
          waitingForSourceTaskContinue:
            onSourceTaskScreen &&
            request.nodeId === currentNode.id &&
            !continuedTaskIds.includes(request.nodeId),
        })),
      })
    }
    if (blockedRoute || busy || editorOpen) return

    // The newest outstanding task/completion request gets priority.
    const request = [...outstandingLcaRequests]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .find(
        (item) =>
          !(
            onSourceTaskScreen &&
            item.nodeId === currentNode.id &&
            !continuedTaskIds.includes(item.nodeId)
          ) &&
          !dismissedRequestIds.includes(item.id) &&
          reminderIsDue(reminderStorageKey(userId, id, item.id)),
      )

    setSelectedRequest(request ?? null)
  }, [
    outstandingLcaRequests,
    editorOpen,
    blockedRoute,
    onSourceTaskScreen,
    currentNode.id,
    continuedTaskIds,
    dismissedRequestIds,
    busy,
    userId,
    id,
  ])

  useEffect(() => {
    if (
      selectedRequest &&
      !outstandingLcaRequests.some(
        (request) => request.id === selectedRequest.id,
      )
    ) {
      setSelectedRequest(null)
    }
  }, [outstandingLcaRequests, selectedRequest])

  const closeReminder = () => {
    if (!selectedRequest) return
    snoozeReminder(reminderStorageKey(userId, id, selectedRequest.id))
    // Suppress the existing backlog after closing, but let a newly completed task
    // trigger its own reminder during the same visit to this challenge.
    setDismissedRequestIds(outstandingLcaRequests.map((request) => request.id))
    setSelectedRequest(null)
  }

  const recordSavings = async () => {
    if (!selectedRequest || busy) return
    setBusy(true)
    try {
      openChallengeLca({ challengeId: id, requestId: selectedRequest.id })
      closeReminder()
    } catch (error) {
      console.error('Failed to open LCA:', error)
      toast.error(
        t('lcaPopup.openFailed', {
          defaultValue: 'Could not open the savings form. Please try again.',
        }),
      )
    } finally {
      setBusy(false)
    }
  }

  const respond = async (
    actionType: 'DEFER_PENDING_LCA' | 'RESOLVE_LCA_NO_SAVINGS',
  ) => {
    if (!selectedRequest || busy) return
    setBusy(true)
    try {
      const result = await amplifyClient.mutations.progressChallenge({
        challengeId: id,
        actionType,
        actionData: JSON.stringify({ lcaRequestId: selectedRequest.id }),
        country,
      })
      if (result.errors?.length || !result.data?.success) {
        throw new Error(
          result.errors?.[0]?.message ||
            result.data?.error ||
            'Could not update LCA request',
        )
      }
      closeReminder()
      await router.invalidate()
    } catch (error) {
      console.error('Failed to update LCA reminder:', error)
      toast.error(
        t('lcaPopup.updateFailed', {
          defaultValue: 'Could not save your choice. Please try again.',
        }),
      )
    } finally {
      setBusy(false)
    }
  }

  if (!selectedRequest || blockedRoute || editorOpen) return null

  return (
    <LcaPopup
      isOpen
      challengeTitle={challengeTitle}
      isCompletion={selectedRequest.context === 'completion'}
      isBusy={busy}
      onRecordSavings={() => {
        void recordSavings()
      }}
      onNoSavings={undefined}
      onRemindLater={() => {
        void respond('DEFER_PENDING_LCA')
      }}
    />
  )
}

export function RouteComponent() {
  const { id } = Route.useParams()
  const data = Route.useLoaderData()
  // Do not mount a child route against missing parent loader data during navigation.
  // Never fall back to an old challenge or node snapshot.
  if (!data?.currentNode || !data.userChallengeData) return <PendingComponent />
  return (
    <ChallengeRouteDataProvider value={data}>
      <ChallengeFlowShell
        id={id}
        title={data.challengeTitle}
        record={data.userChallengeData}
        currentNode={data.currentNode}
        readOnly={data.readOnly}
      >
        <Outlet />
      </ChallengeFlowShell>
      <ChallengeLcaDialogHost key={`lca:${id}`} challengeId={id} />
      <ChallengeLcaReminder key={id} />
    </ChallengeRouteDataProvider>
  )
}
