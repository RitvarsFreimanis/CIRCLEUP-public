import {
  assertHabitSlotReportsAnswered,
  resolveHabitSlotFinalReview,
} from '../../shared/habit-slots'
import { parseSlots } from '../../shared/habit-slot-policy'
import {
  reconcileHabitChallenge,
  syncHabitChallengeSlots,
} from '../../shared/habit-slots'
import { mergeChallengeSavings } from '../../shared/challenge-savings'
import { getItem } from '../../shared/impact-store'
import { commitImpact } from '../../shared/impact-store'
import {
  confirmHabitSavings,
  tutorialCheckIn,
} from '../../shared/habit-savings'
import { recordCompletedTaskLca } from './completed-task-lca'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'
import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { evaluateTransition } from './transition-evaluator'
import { validateAction } from './validators'
import { listAll, safeJsonParse } from './utils'
import {
  appendTaskLca,
  checked,
  requestCompletedTaskLca,
  resolveLcaUpdates,
} from './completion-actions'
import { completeChallenge, progressToNextNode } from './progression-helpers'
import { habitSelectionUpdates } from './habit-selection-updates'

import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/progress-challenge'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)
const client = generateClient<Schema>()
const models = client.models as any

interface LcaRequest {
  id: string
  nodeId: string
  context: 'task' | 'completion'
  createdAt: string
}

const progressHandler = async (event: any) => {
  const {
    challengeId,
    actionType,
    actionData: rawActionData,
    country,
  } = event.arguments
  const userId = event.identity.sub

  try {
    const actionData = safeJsonParse<Record<string, any>>(rawActionData, {})
    if (
      !actionData ||
      typeof actionData !== 'object' ||
      Array.isArray(actionData)
    )
      throw new Error('Invalid action data')
    const initial = await getItem(env.CHALLENGE_PROGRESS_TABLE, {
      userId,
      challengeId,
    })
    if (initial?.selectedHabitId)
      await reconcileHabitChallenge(models, userId, challengeId, {
        events: env.HABIT_CHECK_IN_TABLE,
        links: env.HABIT_SAVINGS_LINK_TABLE,
        progress: env.CHALLENGE_PROGRESS_TABLE,
        tasks: env.TASK_PROGRESS_TABLE,
        personalTasks: env.PERSONAL_TASK_PROGRESS_TABLE,
      })
    const [userChallengeData, challengeResult] = await Promise.all([
      getItem(env.CHALLENGE_PROGRESS_TABLE, { userId, challengeId }),
      models.Challenge.get({ id: challengeId }),
    ])

    const { data: challengeData } = challengeResult

    if (!userChallengeData) {
      return {
        success: false,
        error: 'Challenge not found',
        completed: false,
        validationResult: null,
      }
    }

    if (challengeResult.errors?.length || !challengeData)
      throw new Error('Challenge not found')

    const savingsTables = {
      events: env.HABIT_CHECK_IN_TABLE,
      links: env.HABIT_SAVINGS_LINK_TABLE,
      progress: env.CHALLENGE_PROGRESS_TABLE,
      tasks: env.TASK_PROGRESS_TABLE,
      personalTasks: env.PERSONAL_TASK_PROGRESS_TABLE,
    }
    if (actionType === 'LCA_SUBMIT' && actionData.habitCheckInId) {
      if (!Number.isInteger(actionData.habitSavingsVersion))
        throw new Error('The savings report version is required')
      const result = await confirmHabitSavings(
        models,
        userId,
        challengeId,
        actionData.lcaRequestId,
        actionData.habitCheckInId,
        savingsTables,
        undefined,
        actionData.habitSavingsVersion,
      )
      return {
        success: true,
        error: null,
        completed: result.completed,
        validationResult: {
          resolvedLca: true,
          lcaRequestId: actionData.lcaRequestId,
          sharedHabitSavings: true,
          nodeUnchanged: true,
        },
      }
    }
    if (
      actionType === 'LCA_SUBMIT' &&
      typeof (actionData.reportRequestId || actionData.lcaRequestId) ===
        'string'
    ) {
      const shared = await tutorialCheckIn(
        models,
        userId,
        challengeId,
        actionData.reportRequestId || actionData.lcaRequestId,
        savingsTables,
      )
      if (shared)
        throw new Error(
          'This tutorial uses your habit check-in savings. Refresh to open the shared report.',
        )
    }

    // Extend the existing non-advancing DEFER action to record reflection for
    // a task already saved as complete. Older backends reject this missing-ID
    // payload safely rather than accidentally treating it as node progression.
    if (
      actionType === 'DEFER_PENDING_LCA' &&
      actionData.recordTaskLcaOnly === true
    ) {
      const result = await requestCompletedTaskLca(
        client,
        userId,
        challengeId,
        actionData,
      )
      return {
        ...result,
        validationResult: {
          ...result.validationResult,
          challengeTitle: challengeData.title,
        },
      }
    }

    // A completed dashboard/group task needs reflection without replaying
    // CONTINUE against whichever node the user has reached in the meantime.
    if (
      actionType === 'DEFER_PENDING_LCA' &&
      actionData?.recordCompletedTaskLca === true
    ) {
      const metadata = await recordCompletedTaskLca(
        models,
        userId,
        challengeId,
        actionData,
      )
      return {
        success: true,
        error: null,
        completed: !userChallengeData.active,
        validationResult: { ...metadata, challengeTitle: challengeData?.title },
      }
    }

    // Handle outstanding LCA requests independently of progression.
    // This also allows resolving requests after challenge completion.
    if (
      actionType === 'DEFER_PENDING_LCA' ||
      actionType === 'RESOLVE_LCA_NO_SAVINGS'
    ) {
      const requestId = actionData?.lcaRequestId

      if (typeof requestId !== 'string' || !requestId) {
        throw new Error('LCA request ID is required')
      }

      const requests = safeJsonParse<LcaRequest[]>(
        userChallengeData.deferredLcaRequests,
        [],
      )

      if (!Array.isArray(requests)) {
        throw new Error('Invalid deferred LCA requests')
      }

      const request = requests.find((item: any) => item.id === requestId)

      if (!request) {
        throw new Error('LCA request no longer exists; please refresh')
      }

      if (actionType === 'RESOLVE_LCA_NO_SAVINGS') {
        const tutorial = await tutorialCheckIn(
          models,
          userId,
          challengeId,
          requestId,
          savingsTables,
        )
        if (tutorial) {
          if (
            !tutorial.item ||
            !['REPORTED', 'NONE'].includes(tutorial.item.savingsStatus)
          )
            throw new Error('Record the linked habit savings first')
          await confirmHabitSavings(
            models,
            userId,
            challengeId,
            requestId,
            tutorial.item.id,
            savingsTables,
            undefined,
            tutorial.item.savingsVersion || 0,
          )
          return {
            success: true,
            error: null,
            completed: !userChallengeData.active,
            validationResult: { resolvedLca: true, lcaRequestId: requestId },
          }
        }
        const fresh = checked(
          await models.UserChallengeData.get({ userId, challengeId }),
        )
        if (!fresh) throw new Error('Challenge not found')
        if (request.context === 'completion' && parseSlots(fresh.habitSlots))
          await resolveHabitSlotFinalReview(
            userId,
            challengeId,
            requestId,
            savingsTables,
          )
        else
          checked(
            await models.UserChallengeData.update({
              userId,
              challengeId,
              ...resolveLcaUpdates(fresh, requestId),
            }),
          )
      }

      // Defer leaves the request outstanding.
      // The frontend will close the popup and apply its reminder cooldown.
      return {
        success: true,
        error: null,
        completed: !userChallengeData.active,
        validationResult: {
          lcaRequestId: requestId,
          deferredLca: actionType === 'DEFER_PENDING_LCA',
          resolvedLca: actionType === 'RESOLVE_LCA_NO_SAVINGS',
        },
      }
    }
    const submittedRequestId =
      actionType === 'LCA_SUBMIT' ? actionData?.lcaRequestId : undefined

    const isDeferredLcaSubmit = submittedRequestId !== undefined

    let deferredRequests: LcaRequest[] = []

    if (isDeferredLcaSubmit) {
      if (typeof submittedRequestId !== 'string' || !submittedRequestId) {
        throw new Error('LCA request ID is required')
      }

      const parsedRequests = safeJsonParse<LcaRequest[]>(
        userChallengeData.deferredLcaRequests,
        [],
      )

      if (!Array.isArray(parsedRequests)) {
        throw new Error('Invalid deferred LCA requests')
      }

      deferredRequests = parsedRequests

      if (
        !deferredRequests.some(
          (request: any) => request.id === submittedRequestId,
        )
      ) {
        throw new Error('LCA request no longer exists; please refresh')
      }
    }

    const isLcaSubmit =
      actionType === 'LCA_SUBMIT' &&
      (userChallengeData.pendingLca ||
        isDeferredLcaSubmit ||
        actionData?.saveOnly === true)
    const isSkipStoryPrompt = actionType === 'SKIP_STORY_PROMPT'

    if (!userChallengeData.active && !isLcaSubmit && !isSkipStoryPrompt) {
      return {
        success: false,
        error: 'Challenge already completed',
        completed: true,
        validationResult: null,
      }
    }

    const { data } = await models.ChallengeNode.get({
      id: userChallengeData.currentNodeId,
    })

    if (!data) {
      return {
        success: false,
        error: 'Node mismatch - please refresh',
        completed: false,
        validationResult: null,
      }
    }

    const currentNode = {
      ...data,
      transitions: safeJsonParse(data.transitions, []),
    }

    // Reading another step does not complete the habit. Outstanding tasks are
    // checked at stage boundaries, while selecting an occurrence marks it done.
    const validationResult = await validateAction(
      client,
      currentNode,
      actionType,
      { ...actionData, userId, challengeId },
      country,
      userChallengeData,
      challengeData,
    )

    if (!validationResult.valid) {
      return {
        success: false,
        error: validationResult.metadata.error || 'Validation failed',
        completed: false,
        validationResult: validationResult.metadata,
      }
    }

    if (actionType === 'GO_BACK') {
      const previousNodeId = currentNode.previousNodeId
      if (!previousNodeId) {
        return {
          success: false,
          error: 'No previous node available',
          completed: false,
          validationResult: null,
        }
      }

      const { data: previousNode } = await models.ChallengeNode.get({
        id: previousNodeId,
      })

      if (!previousNode) {
        return {
          success: false,
          error: 'Previous node not found',
          completed: false,
          validationResult: null,
        }
      }

      await models.UserChallengeData.update({
        userId,
        challengeId,
        currentNodeId: previousNodeId,
      })

      return {
        success: true,
        error: null,
        completed: false,
        validationResult: { wentBack: true },
      }
    }

    if (actionType === 'JUMP_TO_NODE') {
      const targetNodeId = actionData.nodeId
      const { data: targetNode } = await models.ChallengeNode.get({
        id: targetNodeId,
      })

      if (!targetNode || targetNode.challengeId !== challengeId) {
        return {
          success: false,
          error: 'Invalid target node',
          completed: false,
          validationResult: null,
        }
      }

      await models.UserChallengeData.update({
        userId,
        challengeId,
        currentNodeId: targetNodeId,
      })

      return {
        success: true,
        error: null,
        completed: false,
        validationResult: { jumpedToNode: true },
      }
    }

    // Handle CLEAR_PENDING_LCA action
    if (actionType === 'CLEAR_PENDING_LCA') {
      await models.UserChallengeData.update({
        userId,
        challengeId,
        pendingLca: false,
        pendingLcaContext: null,
      })

      return {
        success: true,
        error: null,
        completed: false,
        validationResult: { clearedPendingLca: true },
      }
    }

    // Handle CLEAR_PENDING_NARRATIVE action
    if (actionType === 'CLEAR_PENDING_NARRATIVE') {
      await models.UserChallengeData.update({
        userId,
        challengeId,
        pendingNarrative: false,
        pendingNarrativeStage: null,
      })

      return {
        success: true,
        error: null,
        completed: false,
        validationResult: { clearedPendingNarrative: true },
      }
    }

    // Handle SKIP_STORY_PROMPT action
    if (actionType === 'SKIP_STORY_PROMPT') {
      await models.UserChallengeData.update({
        userId,
        challengeId,
        pendingStoryPrompt: false,
      })

      return {
        success: true,
        error: null,
        completed: false,
        validationResult: { skippedStoryPrompt: true },
      }
    }

    // Handle CONTINUE from pending narrative
    if (actionType === 'CONTINUE' && userChallengeData.pendingNarrative) {
      await models.UserChallengeData.update({
        userId,
        challengeId,
        pendingNarrative: false,
        pendingNarrativeStage: null,
      })

      return {
        success: true,
        error: null,
        completed: false,
        validationResult: { clearedPendingNarrative: true },
      }
    }

    const updates: any = {}

    if (actionType === 'QUIZ_SUBMIT') {
      const quizAttempts = safeJsonParse(userChallengeData.quizAttempts, [])
      updates.quizAttempts = JSON.stringify([
        ...quizAttempts,
        {
          nodeId: currentNode.id,
          contentCode: currentNode.contentCode,
          score: validationResult.metadata.score,
          date: new Date().toISOString(),
          questionResults: validationResult.metadata.questionResults,
        },
      ])

      await models.UserChallengeData.update({
        userId,
        challengeId,
        ...updates,
      })

      return {
        success: true,
        error: null,
        completed: false,
        validationResult: validationResult.metadata,
      }
    }

    if (actionType === 'HABIT_SELECT') {
      Object.assign(
        updates,
        habitSelectionUpdates(
          userChallengeData.selectedHabitId,
          validationResult.metadata.habitId,
        ),
      )

      const { data: existingProgress } = await models.UserHabitProgress.get({
        userId,
        habitId: validationResult.metadata.habitId,
      })

      if (!existingProgress) {
        checked(
          await models.UserHabitProgress.create({
            userId,
            habitId: validationResult.metadata.habitId,
            totalCompletions: 0,
            currentStreak: 0,
            customSecondsBetweenCheckIn:
              validationResult.metadata.secondsBetweenCheckIn,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }),
        )
      }

      if (validationResult.metadata.habitSelectionOnly) {
        checked(
          await models.UserChallengeData.update({
            userId,
            challengeId,
            ...updates,
          }),
        )
        return {
          success: true,
          error: null,
          completed: false,
          validationResult: {
            ...validationResult.metadata,
            habitSelected: true,
            nodeUnchanged: true,
          },
        }
      }
      // The real habit-selection node follows its original transition path.
    }

    if (actionType === 'LCA_SUBMIT') {
      const wasPendingLca = userChallengeData.pendingLca
      const lcaContext = userChallengeData.pendingLcaContext
      // Outstanding requests never advance the challenge again.
      const saveOnly = actionData.saveOnly === true || isDeferredLcaSubmit
      if (!wasPendingLca && !saveOnly) {
        throw new Error(
          'LCA request ID is required when submitting outside the pending LCA step',
        )
      }

      const persisted = await commitImpact({
        sourceTable: env.CHALLENGE_PROGRESS_TABLE,
        sourceKey: { userId, challengeId },
        profileTable: env.USER_PROFILE_TABLE,
        userId,
        prepare: async (fresh) => {
          const reportScope =
            actionData.reportRequestId ||
            (submittedRequestId?.startsWith('completion:')
              ? undefined
              : submittedRequestId)
          if (fresh.lcaFinalizedAt)
            throw new Error(
              'The final challenge review is complete; these savings are locked',
            )
          const mergedEntries = mergeChallengeSavings(
            fresh,
            validationResult.metadata.entries,
            reportScope,
            actionData.generalEntriesOnly === true,
          )
          const flags = isDeferredLcaSubmit
            ? resolveLcaUpdates(fresh, submittedRequestId)
            : wasPendingLca && lcaContext === 'completion'
              ? {
                  pendingStoryPrompt: true,
                  lcaFinalizedAt: new Date().toISOString(),
                  explicitHabitLinks: true,
                }
              : {}
          if (
            'lcaFinalizedAt' in flags ||
            (wasPendingLca && lcaContext === 'completion')
          )
            await assertHabitSlotReportsAnswered(fresh, savingsTables)
          const patch = Object.fromEntries(
            Object.entries(flags).map(([key, value]) => [
              key,
              key === 'deferredLcaRequests' || key === 'lcaShownForNodes'
                ? safeJsonParse(value, [])
                : value,
            ]),
          )
          return {
            patch: {
              ...patch,
              lcaResponses: mergedEntries,
              updatedAt: new Date().toISOString(),
            },
            watched: [
              'updatedAt',
              'lcaResponses',
              'deferredLcaRequests',
              'lcaShownForNodes',
              'habitSlotsVersion',
              'habitSlots',
              'lcaFinalizedAt',
            ],
            oldEntries: fresh.lcaResponses,
            oldDomain: challengeData.category,
            entries: mergedEntries,
            domain: challengeData.category,
          }
        },
      })
      // Later node transitions must not overwrite the committed report/flags.
      Object.assign(userChallengeData, persisted)

      let co2NewBadges: string[] = []
      try {
        const result = await client.mutations.awardBadges({
          userId,
          context: 'challenge_complete',
        })
        co2NewBadges = (result.data?.newBadges as string[]) || []
      } catch (error) {
        console.warn('LCA saved; badge refresh failed', error)
      }

      // If saveOnly flag is set (e.g., from dashboard), just save without progressing
      if (saveOnly) {
        return {
          success: true,
          error: null,
          completed: isDeferredLcaSubmit && !userChallengeData.active,
          validationResult: {
            ...validationResult.metadata,
            newBadges: co2NewBadges,
            ...(isDeferredLcaSubmit
              ? {
                  resolvedLca: true,
                  lcaRequestId: submittedRequestId,
                }
              : {}),
          },
        }
      }

      if (wasPendingLca) {
        // Clear LCA flags
        updates.pendingLca = false
        updates.pendingLcaContext = null

        if (lcaContext === 'task') {
          // Proceed with normal transition from the task node
          const nextTransition = evaluateTransition(currentNode, 'CONTINUE', {})

          const ctx = {
            client,
            userId,
            challengeId,
            userChallengeData,
            country,
            updates,
            validationMetadata: validationResult.metadata,
            challengeData,
          }

          if (!nextTransition) {
            return await completeChallenge(ctx)
          }

          return await progressToNextNode(ctx, nextTransition)
        } else if (lcaContext === 'completion') {
          // Post-challenge LCA - clear flag and set story prompt
          await models.UserChallengeData.update({
            userId,
            challengeId,
            ...updates,
            pendingStoryPrompt: true,
            lcaFinalizedAt: new Date().toISOString(),
            explicitHabitLinks: true,
          })

          return {
            success: true,
            error: null,
            completed: true,
            validationResult: {
              ...validationResult.metadata,
              newBadges: co2NewBadges,
              showStoryPrompt: true,
            },
          }
        }
      }
      // If not pending LCA, fall through to normal progression flow
    }

    // Fallback for an older/open client or a failed reminder-only request.
    // Saved task completion is authoritative. Tutorial completion also asks for LCA.
    if (currentNode.type === 'task' && actionType === 'CONTINUE') {
      const task = checked(
        await models.UserTaskProgress.get({
          userId,
          challengeId,
          taskCode: currentNode.contentCode,
          taskCountry: country,
        }),
      )
      if (task?.completed) {
        const fresh = checked(
          await models.UserChallengeData.get({ userId, challengeId }),
        )
        if (!fresh) throw new Error('Challenge not found')
        const queued = appendTaskLca(fresh, currentNode.id)
        // Keep the request even if the later stage check refuses advancement.
        if (Object.keys(queued.updates).length) {
          checked(
            await models.UserChallengeData.update({
              userId,
              challengeId,
              ...queued.updates,
            }),
          )
        }
        userChallengeData.deferredLcaRequests =
          queued.updates.deferredLcaRequests ?? fresh.deferredLcaRequests
        validationResult.metadata = {
          ...validationResult.metadata,
          showLcaPopup: !!queued.request,
          lcaRequestId: queued.request?.id,
        }
      }
    }
    const nextTransition = evaluateTransition(
      currentNode,
      actionType,
      actionData,
    )

    // Save diagnostic response together with resulting stage
    if (
      currentNode.type === 'diagnostic_quiz' &&
      actionType === 'CONTINUE' &&
      nextTransition
    ) {
      const { data: targetNode } = await models.ChallengeNode.get({
        id: nextTransition.targetNodeId,
      })

      const diagnosticResponses = safeJsonParse(
        userChallengeData.diagnosticResponses,
        [],
      )

      const response = {
        nodeId: currentNode.id,
        contentCode: currentNode.contentCode,

        question: actionData.diagnosticQuestion,
        answer: actionData.diagnosticAnswer,
        choice: actionData.choice,

        targetNodeId: nextTransition.targetNodeId,
        stage: targetNode?.expectedStage ?? null,

        answeredAt: new Date().toISOString(),
      }

      const responsesWithoutCurrentNode = diagnosticResponses.filter(
        (r: any) => r.nodeId !== currentNode.id,
      )

      updates.diagnosticResponses = JSON.stringify([
        ...responsesWithoutCurrentNode,
        response,
      ])
    }

    const ctx = {
      client,
      userId,
      challengeId,
      userChallengeData,
      country,
      updates,
      validationMetadata: validationResult.metadata,
      challengeData,
    }

    if (!nextTransition) {
      return await completeChallenge(ctx)
    }

    return await progressToNextNode(ctx, nextTransition)
  } catch (error) {
    console.error('Progress challenge error:', error)
    return {
      success: false,
      error: (error as Error).message || 'Unknown error',
      completed: false,
      validationResult: null,
    }
  }
}

export const handler = async (event: any) => {
  const result: any = await progressHandler(event)
  if (
    result?.success &&
    ['CONTINUE', 'DEFER_PENDING_LCA', 'HABIT_SELECT'].includes(
      event.arguments.actionType,
    )
  ) {
    try {
      const userId = event.identity.sub
      const state = await getItem(env.CHALLENGE_PROGRESS_TABLE, {
        userId,
        challengeId: event.arguments.challengeId,
      })
      if (state?.selectedHabitId) {
        await syncHabitChallengeSlots(models, userId, state.selectedHabitId, {
          events: env.HABIT_CHECK_IN_TABLE,
          links: env.HABIT_SAVINGS_LINK_TABLE,
          progress: env.CHALLENGE_PROGRESS_TABLE,
          tasks: env.TASK_PROGRESS_TABLE,
          personalTasks: env.PERSONAL_TASK_PROGRESS_TABLE,
        })
        const latest = await getItem(env.CHALLENGE_PROGRESS_TABLE, {
          userId,
          challengeId: event.arguments.challengeId,
        })
        const metadata: any = result.validationResult
        if (
          metadata?.lcaRequestId &&
          latest &&
          !safeJsonParse<any[]>(latest.deferredLcaRequests, []).some(
            (request) => request.id === metadata.lcaRequestId,
          )
        )
          metadata.showLcaPopup = false
      }
    } catch (error) {
      console.warn(
        'Task saved; habit reflection synchronization will retry on the next habit save',
        error,
      )
    }
  }
  return result
}
