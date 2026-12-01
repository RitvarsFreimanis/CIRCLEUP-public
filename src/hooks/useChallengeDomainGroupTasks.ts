import { useQuery } from '@tanstack/react-query'
import type { Schema } from 'amplify/data/resource'
import type { ChallengeGroupTask } from '@/utils/challengeDomain'
import { amplifyClient } from '@/utils/amplifyClient'

type Assignment = Schema['ChallengeGroupTodoAssignment']['type']

function checkErrors(errors?: ReadonlyArray<{ message: string }>) {
  if (errors?.length) throw new Error(errors.map(error => error.message).join('; '))
}

async function limited<T, R>(values: T[], load: (value: T) => Promise<R>): Promise<R[]> {
  const output: R[] = new Array(values.length)
  let cursor = 0
  await Promise.all(Array.from({ length: Math.min(6, values.length) }, async () => {
    while (cursor < values.length) { const index = cursor++; output[index] = await load(values[index]) }
  }))
  return output
}

export function useChallengeDomainGroupTasks(userId: string, challengeIds: string[], country: string) {
  const ids = [...new Set(challengeIds)].sort()
  return useQuery<ChallengeGroupTask[]>({
    queryKey: ['challenge-group-task-summary', userId, ids, country],
    enabled: !!userId && ids.length > 0,
    staleTime: 15_000, refetchOnMount: 'always', refetchOnWindowFocus: true,
    refetchInterval: 60_000, refetchIntervalInBackground: false,
    queryFn: async () => {
      const assignments: Assignment[] = []
      let nextToken: string | undefined
      do {
        const result = await amplifyClient.models.ChallengeGroupTodoAssignment.list({
          filter: { userId: { eq: userId } }, limit: 250, nextToken,
        })
        checkErrors(result.errors)
        assignments.push(...result.data.filter(row => row.userId === userId))
        nextToken = result.nextToken || undefined
      } while (nextToken)

      const todoIds = [...new Set(assignments.map(row => row.todoId))]
      const todos = await limited(todoIds, async id => {
        const result = await amplifyClient.models.ChallengeGroupTodo.get({ id })
        checkErrors(result.errors)
        return result.data
      })
      const relevantTodos = new Map(todos.filter((todo): todo is NonNullable<typeof todo> => !!todo && ids.includes(todo.challengeId)).map(todo => [todo.id, todo]))
      const assigned = assignments.filter(row => relevantTodos.has(row.todoId))
      const rows = await limited(assigned, async (assignment): Promise<ChallengeGroupTask | null> => {
        const todo = relevantTodos.get(assignment.todoId)!
        const base = { assignmentId: assignment.todoId, userId, challengeId: todo.challengeId,
          ownerId: todo.ownerId, title: todo.title, createdAt: assignment.createdAt || todo.createdAt || '' }
        if (assignment.personalTaskId && assignment.sourceType !== 'CHALLENGE_TASK') {
          const [task, progress] = await Promise.all([
            amplifyClient.models.PersonalTask.get({ id: assignment.personalTaskId }),
            amplifyClient.models.PersonalTaskProgress.get({ userId, personalTaskId: assignment.personalTaskId }),
          ])
          checkErrors(task.errors); checkErrors(progress.errors)
          if (!task.data) return null
          return { ...base, personalTaskId: assignment.personalTaskId, title: task.data.taskName || todo.title,
            completed: !!progress.data?.completed }
        }
        const taskCode = assignment.sourceTaskCode || todo.sourceTaskCode
        const taskCountry = assignment.sourceTaskCountry || todo.sourceTaskCountry || country
        if (!taskCode || !taskCountry) return null
        const progress = await amplifyClient.models.UserTaskProgress.get({
          userId, challengeId: todo.challengeId, taskCode, taskCountry,
        })
        checkErrors(progress.errors)
        return { ...base, taskCode, taskCountry, completed: !!progress.data?.completed }
      })
      return rows.filter((row): row is ChallengeGroupTask => !!row)
    },
  })
}
