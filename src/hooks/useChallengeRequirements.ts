import { useQuery } from '@tanstack/react-query'
import type { Schema } from 'amplify/data/resource'
import { amplifyClient } from '@/utils/amplifyClient'

type Task = Schema['UserTaskProgress']['type']
export function useChallengeRequirements(userId: string, challengeId: string) {
  return useQuery({
    queryKey: ['challenge-requirements', userId, challengeId],
    enabled: !!userId && !!challengeId, staleTime: 10_000, refetchOnWindowFocus: true,
    queryFn: async () => {
      const tasks: Task[] = []
      let nextToken: string | undefined
      do {
        const result = await amplifyClient.models.UserTaskProgress.list({
          filter: { userId: { eq: userId }, challengeId: { eq: challengeId } }, limit: 250, nextToken,
        })
        if (result.errors?.length) throw new Error(result.errors.map(error => error.message).join('; '))
        tasks.push(...result.data.filter(task => task.userId === userId && task.challengeId === challengeId))
        nextToken = result.nextToken || undefined
      } while (nextToken)
      return tasks
    },
  })
}
