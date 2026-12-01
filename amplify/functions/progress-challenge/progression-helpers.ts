import { parseSlots } from '../../shared/habit-slot-policy'
import { checkIfCompletionLcaShouldShow } from './lca-helpers'
import { listAll, safeJsonParse } from './utils'
import { checked } from './completion-actions'

async function syncPublicChallengeProgress(
  client: any,
  input: {
    userId: string
    challengeId: string
    stage?: number
    active: boolean
    startedAt?: string
    completedAt?: string
  },
) {
  const { data: existing } =
    await client.models.PublicUserChallengeProgress.get({
      userId: input.userId,
      challengeId: input.challengeId,
    })

  if (existing) {
    await client.models.PublicUserChallengeProgress.update(input)
  } else {
    await client.models.PublicUserChallengeProgress.create(input)
  }
}

async function checkStageTasksCompleted(
  client: any,
  userId: string,
  challengeId: string,
  state?: any,
): Promise<boolean> {
  const tasks = await listAll(client.models.UserTaskProgress.list, {
    filter: {
      userId: { eq: userId },
      challengeId: { eq: challengeId },
    },
  })
  if (tasks.length === 0) return true

  const slots = parseSlots(state?.habitSlots)
  for (const task of tasks as any[]) {
    if (slots) {
      const content = checked(
        await client.models.ContentTask.get({
          code: task.taskCode,
          country: task.taskCountry,
        }),
      )
      if (content?.tutorial) {
        if (!slots.length || !slots.every((slot) => !!slot.checkInId))
          return false
        continue
      }
    }
    if (!task.completed) return false
  }
  return true
}

interface ProgressionContext {
  client: any
  userId: string
  challengeId: string
  userChallengeData: any
  country: string
  updates: Record<string, any>
  validationMetadata: any
  challengeData?: any
}

/**
 * Handles challenge completion - either completes immediately or shows completion LCA
 */
export async function completeChallenge(ctx: ProgressionContext) {
  if (!ctx.challengeData) {
    throw new Error('Challenge not found')
  }

  const habitId =
    ctx.updates.selectedHabitId ?? ctx.userChallengeData.selectedHabitId
  if (habitId) {
    // Fetch challengeHabit, and habitProgress in parallel
    const [challengeHabitResult, habitProgressResult] = await Promise.all([
      ctx.client.models.ChallengeHabit.get({
        challengeId: ctx.challengeId,
        habitId: habitId,
      }),
      ctx.client.models.UserHabitProgress.get({
        userId: ctx.userId,
        habitId: habitId,
      }),
    ])

    const challengeHabit = challengeHabitResult.data
    const habitProgress = habitProgressResult.data

    if (challengeHabit) {
      const slots = parseSlots(
        ctx.updates.habitSlots ?? ctx.userChallengeData.habitSlots,
      )
      const completions = slots
        ? slots.filter((slot) => slot.checkInId).length
        : habitProgress?.totalCompletions || 0
      const required = slots ? slots.length : challengeHabit.requiredCompletions

      if (completions < required) {
        checked(
          await ctx.client.models.UserChallengeData.update({
            userId: ctx.userId,
            challengeId: ctx.challengeId,
            active: true,
            waitingForHabitCompletion: true,
            ...ctx.updates,
          }),
        )

        await syncPublicChallengeProgress(ctx.client, {
          userId: ctx.userId,
          challengeId: ctx.challengeId,
          stage: ctx.updates.stage ?? ctx.userChallengeData.stage ?? 0,
          active: true,
        })

        return {
          success: true,
          error: null,
          completed: false,
          validationResult: {
            ...ctx.validationMetadata,
            habitIncomplete: true,
            habitCompletions: completions,
            habitRequired: required,
          },
        }
      }
    } else {
      return {
        success: false,
        error: "Couldn't find needed habit for challenge",
        completed: false,
      }
    }
  }

  // Finishing is a boundary too: moving past an unfinished task within a stage
  // must not silently turn that task or the whole challenge into a completion.
  if (
    !(await checkStageTasksCompleted(ctx.client, ctx.userId, ctx.challengeId, {
      ...ctx.userChallengeData,
      ...ctx.updates,
    }))
  ) {
    return {
      success: false,
      error: 'tasks_incomplete',
      completed: false,
      validationResult: null,
    }
  }

  const shouldShowCompletionLca = await checkIfCompletionLcaShouldShow(
    ctx.client,
    ctx.challengeData,
    ctx.country,
  )

  const requests = safeJsonParse<
    Array<{
      id: string
      nodeId: string
      context: 'task' | 'completion'
      createdAt: string
    }>
  >(
    ctx.updates.deferredLcaRequests ??
      ctx.userChallengeData.deferredLcaRequests,
    [],
  )

  if (!Array.isArray(requests)) {
    throw new Error('Invalid deferred LCA requests')
  }

  const lastTaskRequest = requests.find(
    (request) =>
      request.nodeId === ctx.userChallengeData.currentNodeId &&
      request.context === 'task',
  )
  const completionRequestId =
    lastTaskRequest?.id ?? `completion:${ctx.challengeId}`
  const completionRequest = requests.find(
    (request) => request.id === completionRequestId,
  )

  const outstandingRequests = shouldShowCompletionLca
    ? completionRequest
      ? requests.map((request) =>
          request.id === completionRequestId
            ? { ...request, context: 'completion' as const }
            : request,
        )
      : [
          ...requests,
          {
            id: completionRequestId,
            nodeId: ctx.userChallengeData.currentNodeId,
            context: 'completion',
            createdAt: new Date().toISOString(),
          },
        ]
    : requests

  const completionUpdates = {
    ...ctx.updates,
    explicitHabitLinks: true,
    active: false,
    waitingForHabitCompletion: false,
    completedAt: new Date().toISOString(),

    // Completion LCA no longer forces navigation.
    pendingLca: false,
    pendingLcaContext: null,

    deferredLcaRequests: JSON.stringify(outstandingRequests),

    // Preserve the existing sequence: resolve the final LCA
    // before offering the story prompt.
    pendingStoryPrompt: !shouldShowCompletionLca,
  }

  checked(
    await ctx.client.models.UserChallengeData.update({
      userId: ctx.userId,
      challengeId: ctx.challengeId,
      ...completionUpdates,
    }),
  )

  await syncPublicChallengeProgress(ctx.client, {
    userId: ctx.userId,
    challengeId: ctx.challengeId,
    stage: ctx.updates.stage ?? ctx.userChallengeData.stage ?? 0,
    active: false,
    completedAt: completionUpdates.completedAt,
  })
  const { data: badgeResult } = await ctx.client.mutations.awardBadges({
    userId: ctx.userId,
    context: 'challenge_complete',
  })
  const newBadges = (badgeResult?.newBadges as Array<string>) || []

  return {
    success: true,
    error: null,
    completed: true,
    validationResult: {
      ...ctx.validationMetadata,
      newBadges,
      ...(shouldShowCompletionLca
        ? {
            showLcaPopup: true,
            lcaRequestId: completionRequestId,
          }
        : {
            showStoryPrompt: true,
          }),
    },
  }
}

/**
 * Handles progression to next node
 */
export async function progressToNextNode(
  ctx: ProgressionContext,
  transition: any,
) {
  const { data: nextNode } = await ctx.client.models.ChallengeNode.get({
    id: transition.targetNodeId,
  })

  if (!nextNode) {
    throw new Error('Next node not found')
  }

  const newStage = transition.setStage ?? ctx.userChallengeData.stage
  const finalStage = Math.max(ctx.userChallengeData.stage || 0, newStage)

  const stageIncreased = finalStage > (ctx.userChallengeData.stage || 0)

  if (stageIncreased) {
    const allTasksComplete = await checkStageTasksCompleted(
      ctx.client,
      ctx.userId,
      ctx.challengeId,
      { ...ctx.userChallengeData, ...ctx.updates },
    )

    if (!allTasksComplete) {
      return {
        success: false,
        error: 'tasks_incomplete',
        completed: false,
        validationResult: null,
      }
    }
  }

  if (stageIncreased && finalStage > 0) {
    if (ctx.challengeData?.narrativeStages) {
      const narrativeStages = JSON.parse(ctx.challengeData.narrativeStages)
      const hasNarrativeForStage = narrativeStages.some(
        (s: any) => s.stage + 1 == finalStage,
      )

      if (hasNarrativeForStage) {
        checked(
          await ctx.client.models.UserChallengeData.update({
            userId: ctx.userId,
            challengeId: ctx.challengeId,
            currentNodeId: nextNode.id,
            stage: finalStage,
            pendingNarrative: true,
            pendingNarrativeStage: finalStage,
            ...ctx.updates,
          }),
        )

        await syncPublicChallengeProgress(ctx.client, {
          userId: ctx.userId,
          challengeId: ctx.challengeId,
          stage: finalStage,
          active: true,
        })

        return {
          success: true,
          error: null,
          completed: false,
          validationResult: {
            ...ctx.validationMetadata,
            showNarrative: true,
          },
        }
      }
    }
  }

  checked(
    await ctx.client.models.UserChallengeData.update({
      userId: ctx.userId,
      challengeId: ctx.challengeId,
      currentNodeId: nextNode.id,
      stage: finalStage,
      ...ctx.updates,
    }),
  )

  await syncPublicChallengeProgress(ctx.client, {
    userId: ctx.userId,
    challengeId: ctx.challengeId,
    stage: finalStage,
    active: true,
  })

  return {
    success: true,
    error: null,
    completed: false,
    validationResult: ctx.validationMetadata,
  }
}
