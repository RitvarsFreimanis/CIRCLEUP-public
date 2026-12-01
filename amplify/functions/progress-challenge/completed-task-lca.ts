// Record a reflection after completion outside the current task node. This never
// changes progression, task completion, saved LCA answers or other requests.
export async function recordCompletedTaskLca(
  models: any,
  userId: string,
  challengeId: string,
  input: { taskCode?: string; taskCountry?: string; personalTaskId?: string },
) {
  const checked = (result: any) => {
    if (result.errors?.length) throw new Error(result.errors[0].message)
    return result.data
  }
  const list = async (model: any, filter: any) => {
    const rows: any[] = []
    let nextToken: string | undefined
    do {
      const result = await model.list({ filter, limit: 250, nextToken })
      rows.push(...(checked(result) || []))
      nextToken = result.nextToken || undefined
    } while (nextToken)
    return rows
  }
  const record = checked(
    await models.UserChallengeData.get({ userId, challengeId }),
  )
  if (!record) throw new Error('Challenge not found')
  let nodeId = record.currentNodeId
  let requestId: string
  let tutorial = false
  if (input.personalTaskId) {
    const progress = checked(
      await models.PersonalTaskProgress.get({
        userId,
        personalTaskId: input.personalTaskId,
      }),
    )
    if (!progress?.completed) throw new Error('Task is not completed')
    const assignments = await list(models.ChallengeGroupTodoAssignment, {
      userId: { eq: userId },
      personalTaskId: { eq: input.personalTaskId },
    })
    let belongs = false
    for (const assignment of assignments) {
      const todo = checked(
        await models.ChallengeGroupTodo.get({ id: assignment.todoId }),
      )
      if (todo?.challengeId === challengeId) belongs = true
    }
    if (!belongs)
      throw new Error('Task is not assigned to this user in this challenge')
    const task = checked(
      await models.PersonalTask.get({ id: input.personalTaskId }),
    )
    if (task?.taskCode && input.taskCountry) {
      const content = checked(
        await models.ContentTask.get({
          code: task.taskCode,
          country: input.taskCountry,
        }),
      )
      tutorial = content?.tutorial === true
    }
    requestId = `personal-task:${input.personalTaskId}`
  } else {
    if (!input.taskCode || !input.taskCountry)
      throw new Error('Task code and country are required')
    const progress = checked(
      await models.UserTaskProgress.get({
        userId,
        challengeId,
        taskCode: input.taskCode,
        taskCountry: input.taskCountry,
      }),
    )
    if (!progress?.completed) throw new Error('Task is not completed')
    const nodes = await list(models.ChallengeNode, {
      challengeId: { eq: challengeId },
      type: { eq: 'task' },
      contentCode: { eq: input.taskCode },
    })
    // Prefer the saved task node when a challenge reuses content.
    const node = nodes.find((row) => row.id === nodeId) || nodes[0]
    if (node) nodeId = node.id
    else {
      let belongs = false
      const assignments = await list(models.ChallengeGroupTodoAssignment, {
        userId: { eq: userId },
      })
      for (const assignment of assignments) {
        const todo = checked(
          await models.ChallengeGroupTodo.get({ id: assignment.todoId }),
        )
        if (
          todo?.challengeId === challengeId &&
          (assignment.sourceTaskCode || todo.sourceTaskCode) ===
            input.taskCode &&
          (assignment.sourceTaskCountry || todo.sourceTaskCountry) ===
            input.taskCountry
        )
          belongs = true
      }
      if (!belongs) throw new Error('Task does not belong to this challenge')
    }
    const content = checked(
      await models.ContentTask.get({
        code: input.taskCode,
        country: input.taskCountry,
      }),
    )
    if (!content) throw new Error('Task content not found')
    tutorial = content.tutorial === true
    requestId = node
      ? `task:${node.id}`
      : `group-task:${input.taskCode}:${input.taskCountry}`
  }
  const history =
    typeof record.lcaShownForNodes === 'string'
      ? JSON.parse(record.lcaShownForNodes)
      : record.lcaShownForNodes || []
  if (Array.isArray(history) && history.includes(requestId))
    return { lcaRequestId: null, showLcaPopup: false }
  const parsed =
    typeof record.deferredLcaRequests === 'string'
      ? JSON.parse(record.deferredLcaRequests)
      : (record.deferredLcaRequests ?? [])
  if (!Array.isArray(parsed)) throw new Error('Invalid deferred LCA requests')
  if (!parsed.some((request) => request.id === requestId)) {
    checked(
      await models.UserChallengeData.update({
        userId,
        challengeId,
        deferredLcaRequests: JSON.stringify([
          ...parsed,
          {
            id: requestId,
            nodeId,
            context: 'task',
            tutorial,
            createdAt: new Date().toISOString(),
          },
        ]),
      }),
    )
  }
  return { lcaRequestId: requestId, showLcaPopup: true }
}
