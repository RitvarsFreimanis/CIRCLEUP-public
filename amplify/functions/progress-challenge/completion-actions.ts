import { listAll, safeJsonParse } from './utils'

export interface LcaRequest {
  id: string
  nodeId: string
  context: 'task' | 'completion'
  createdAt: string
}

export function checked(result: any) {
  if (result.errors?.length) throw new Error(result.errors[0].message)
  return result.data
}

export function lcaRequests(state: any): LcaRequest[] {
  const requests = safeJsonParse<LcaRequest[]>(state.deferredLcaRequests, [])
  if (!Array.isArray(requests)) throw new Error('Invalid deferred LCA requests')
  return requests
}

export function resolvedLcaIds(state: any): string[] {
  const ids = safeJsonParse<string[]>(state.lcaShownForNodes, [])
  if (!Array.isArray(ids)) throw new Error('Invalid resolved LCA history')
  return ids.filter((id: unknown): id is string => typeof id === 'string')
}

export function resolveLcaUpdates(state: any, requestId: string) {
  const requests = lcaRequests(state)
  const request = requests.find(item => item.id === requestId)
  if (!request) throw new Error('LCA request no longer exists; please refresh')
  return {
    deferredLcaRequests: JSON.stringify(requests.filter(item => item.id !== requestId)),
    lcaShownForNodes: JSON.stringify([...new Set([...resolvedLcaIds(state), requestId])]),
    ...(request.context === 'completion' ? { pendingStoryPrompt: true, explicitHabitLinks: true, lcaFinalizedAt: new Date().toISOString() } : {}),
  }
}

export function appendTaskLca(state: any, nodeId: string) {
  const requestId = `task:${nodeId}`
  const requests = lcaRequests(state)
  const existing = requests.find(item => item.id === requestId)
  if (existing) return { request: existing, updates: {} }
  if (resolvedLcaIds(state).includes(requestId)) return { request: undefined, updates: {} }
  const request: LcaRequest = { id: requestId, nodeId, context: 'task', createdAt: new Date().toISOString() }
  return { request, updates: { deferredLcaRequests: JSON.stringify([...requests, request]) } }
}

// This operation only records reflection for a task that has ALREADY been saved
// as complete. It never writes task progress or evaluates a node transition.
export async function requestCompletedTaskLca(client: any, userId: string, challengeId: string, input: any) {
  let sourceId: string
  if (typeof input.personalTaskId === 'string' && input.personalTaskId) {
    const personalTaskId = input.personalTaskId
    const progress = checked(await client.models.PersonalTaskProgress.get({ userId, personalTaskId }))
    if (!progress?.completed || progress.userId !== userId) throw new Error('Complete the assigned task first')
    const assignments = await listAll<any>(client.models.ChallengeGroupTodoAssignment.list, {
      filter: { userId: { eq: userId }, personalTaskId: { eq: personalTaskId } },
    })
    let linked = false
    for (const assignment of assignments) {
      if (assignment.userId !== userId || assignment.personalTaskId !== personalTaskId) continue
      const todo = checked(await client.models.ChallengeGroupTodo.get({ id: assignment.todoId }))
      if (todo?.challengeId === challengeId) { linked = true; break }
    }
    if (!linked) throw new Error('Task is not assigned to you in this challenge')
    sourceId = `personal:${personalTaskId}`
  } else {
    const { taskCode, taskCountry } = input
    if (typeof taskCode !== 'string' || !taskCode || typeof taskCountry !== 'string' || !taskCountry) {
      throw new Error('Task code and country are required')
    }
    const progress = checked(await client.models.UserTaskProgress.get({ userId, challengeId, taskCode, taskCountry }))
    if (!progress?.completed || progress.userId !== userId || progress.challengeId !== challengeId) {
      throw new Error('Complete the task first')
    }
    const nodes = await listAll<any>(client.models.ChallengeNode.list, {
      filter: { challengeId: { eq: challengeId }, type: { eq: 'task' }, contentCode: { eq: taskCode } },
    })
    const state = checked(await client.models.UserChallengeData.get({ userId, challengeId }))
    const source = nodes.find(node => node.id === state?.currentNodeId) || nodes[0]
    if (!source) {
      const assignments = await listAll<any>(client.models.ChallengeGroupTodoAssignment.list, {
        filter: { userId: { eq: userId }, sourceTaskCode: { eq: taskCode }, sourceTaskCountry: { eq: taskCountry } },
      })
      let linked = false
      for (const assignment of assignments) {
        if (assignment.userId !== userId || assignment.sourceType !== 'CHALLENGE_TASK' ||
          assignment.sourceTaskCode !== taskCode || assignment.sourceTaskCountry !== taskCountry) continue
        const todo = checked(await client.models.ChallengeGroupTodo.get({ id: assignment.todoId }))
        if (todo?.challengeId === challengeId) { linked = true; break }
      }
      if (!linked) throw new Error('Task does not belong to this challenge')
    }
    sourceId = source?.id || `group-task:${challengeId}:${taskCode}:${taskCountry}`
  }
  const state = checked(await client.models.UserChallengeData.get({ userId, challengeId }))
  if (!state) throw new Error('Start this challenge before recording its LCA')
  const queued = appendTaskLca(state, sourceId)
  if (queued.request && Object.keys(queued.updates).length) {
    checked(await client.models.UserChallengeData.update({ userId, challengeId, ...queued.updates }))
  }
  return { success: true, error: null, completed: !state.active, validationResult: {
    taskAlreadyCompleted: true, nodeUnchanged: true, showLcaPopup: !!queued.request,
    lcaRequestId: queued.request?.id, lcaContext: queued.request?.context,
  } }
}
