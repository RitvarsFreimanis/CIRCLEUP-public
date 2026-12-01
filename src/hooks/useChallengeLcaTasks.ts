import { useQuery } from '@tanstack/react-query'
import { amplifyClient } from '@/utils/amplifyClient'
import type { TaskLcaSource } from '@/utils/taskLcaStatus'
import { jsonArray } from '@/utils/taskLcaStatus'

const checked = (result: any) => {
  if (result.errors?.length) throw new Error(result.errors[0].message)
  return result.data
}
async function all(
  model: any,
  filter: Record<string, unknown>,
): Promise<any[]> {
  const rows: any[] = []
  let nextToken: string | undefined
  do {
    const result = await model.list({ filter, limit: 250, nextToken })
    rows.push(...(checked(result) || []))
    nextToken = result.nextToken || undefined
  } while (nextToken)
  return rows
}
export async function loadChallengeLcaTasks(
  models: any,
  userId: string,
  challengeId: string,
  country: string,
  requestIds: string[],
) {
  const [progress, nodes, assignments] = await Promise.all([
    all(models.UserTaskProgress, {
      userId: { eq: userId },
      challengeId: { eq: challengeId },
    }),
    all(models.ChallengeNode, {
      challengeId: { eq: challengeId },
      type: { eq: 'task' },
    }),
    all(models.ChallengeGroupTodoAssignment, { userId: { eq: userId } }),
  ])
  const sources = new Map<string, TaskLcaSource>()
  const contents = new Map<string, Promise<any>>()
  const content = (code: string, locale: string) => {
    const key = JSON.stringify([code, locale])
    if (!contents.has(key))
      contents.set(
        key,
        models.ContentTask.get({ code, country: locale }).then(checked),
      )
    return contents.get(key)!
  }
  const standard = async (
    code: string,
    locale: string,
    completed: boolean,
    fallback?: string,
  ) => {
    const task = await content(code, locale)
    const matches = nodes.filter((node) => node.contentCode === code)
    // A request proves that a repeated task node was reached; a progress row
    // alone cannot prove that every future node reusing that content was seen.
    const known = matches.filter((node) =>
      requestIds.includes(`task:${node.id}`),
    )
    const relevant = known.length ? known : matches.slice(0, 1)
    for (const node of relevant.length ? relevant : [null]) {
      const key = node ? `task:${node.id}` : `group:${code}:${locale}`
      const aliases = node
        ? [`task:${node.id}`]
        : [
            `group-task:${code}:${locale}`,
            `task:group-task:${challengeId}:${code}:${locale}`,
          ]
      sources.set(key, {
        key,
        title: task?.taskName || fallback || code,
        description: task?.lcaDescription || '',
        completed,
        tutorial: task?.tutorial === true,
        taskCode: code,
        taskCountry: locale,
        aliases,
      })
    }
  }
  for (const row of progress) {
    if (row.userId === userId && row.challengeId === challengeId)
      await standard(row.taskCode, row.taskCountry, !!row.completed)
  }
  for (const assignment of assignments) {
    if (assignment.userId !== userId) continue
    const todo = checked(
      await models.ChallengeGroupTodo.get({ id: assignment.todoId }),
    )
    if (todo?.challengeId !== challengeId) continue
    if (
      assignment.personalTaskId &&
      assignment.sourceType !== 'CHALLENGE_TASK'
    ) {
      const personalTaskId = assignment.personalTaskId
      const [task, state] = await Promise.all([
        models.PersonalTask.get({ id: personalTaskId }).then(checked),
        models.PersonalTaskProgress.get({ userId, personalTaskId }).then(
          checked,
        ),
      ])
      if (!task) continue
      const original = task.taskCode
        ? await content(task.taskCode, country)
        : null
      const aliases = [
        `personal-task:${personalTaskId}`,
        `task:personal:${personalTaskId}`,
      ]
      const key = `personal:${personalTaskId}`
      sources.set(key, {
        key,
        title: task.taskName || todo.title,
        description: task.lcaDescription || original?.lcaDescription || '',
        completed: !!state?.completed,
        tutorial: original?.tutorial === true,
        aliases,
        personalTaskId,
        taskCountry: country,
      })
    } else {
      const code = assignment.sourceTaskCode || todo.sourceTaskCode
      const locale =
        assignment.sourceTaskCountry || todo.sourceTaskCountry || country
      if (!code) continue
      const state = checked(
        await models.UserTaskProgress.get({
          userId,
          challengeId,
          taskCode: code,
          taskCountry: locale,
        }),
      )
      await standard(code, locale, !!state?.completed, todo.title)
    }
  }
  // Requests/history can outlive a progress row, for example in older data.
  for (const node of nodes) {
    if (
      requestIds.includes(`task:${node.id}`) &&
      !sources.has(`task:${node.id}`)
    )
      await standard(node.contentCode, country, true)
  }
  return [...sources.values()]
}
export function useChallengeLcaTasks(
  userId: string,
  challengeId: string,
  country: string,
  pending: unknown,
  resolved: unknown,
) {
  const ids = [
    ...new Set(
      [
        ...jsonArray(pending).map((item) => (item as any)?.id),
        ...jsonArray(resolved),
      ].filter((id): id is string => typeof id === 'string'),
    ),
  ].sort()
  return useQuery<TaskLcaSource[]>({
    queryKey: ['challenge-lca-tasks', userId, challengeId, country, ids],
    enabled: !!userId && !!challengeId && !!country,
    queryFn: () =>
      loadChallengeLcaTasks(
        amplifyClient.models,
        userId,
        challengeId,
        country,
        ids,
      ),
    staleTime: 15_000,
    refetchOnMount: 'always',
  })
}
