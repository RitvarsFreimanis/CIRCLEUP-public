import { useQuery } from '@tanstack/react-query'
import type { Schema } from 'amplify/data/resource'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import { buildJournal } from '@/utils/learningJournal'
import type { JournalNode } from '@/utils/learningJournal'

export function useLearningJournal(userId: string, country: string) {
  return useQuery({
    queryKey: ['learning-journal', userId, country],
    enabled: !!userId && !!country,
    staleTime: 60_000,
    queryFn: async () => {
      const [articles, challenges, records] = await Promise.all([
        listAll<Schema['ContentArticle']['type']>(
          amplifyClient.models.ContentArticle.list,
          {
            filter: {
              country: { eq: country },
              includeInResources: { eq: true },
            },
            limit: 250,
          },
        ),
        listAll<Schema['Challenge']['type']>(
          amplifyClient.models.Challenge.list,
          {
            filter: {
              or: [
                { country: { eq: country.toLowerCase() } },
                { country: { eq: country.toUpperCase() } },
              ],
            },
            limit: 250,
          },
        ),
        listAll<Schema['UserChallengeData']['type']>(
          amplifyClient.models.UserChallengeData.list,
          { filter: { userId: { eq: userId } }, limit: 250 },
        ),
      ])
      // Bounded concurrency: one node query per challenge, not one article fetch per node.
      const allNodes: JournalNode[] = []
      let cursor = 0
      await Promise.all(
        Array.from({ length: Math.min(4, challenges.length) }, async () => {
          while (cursor < challenges.length) {
            const challenge = challenges[cursor++]
            const nodes = await listAll<JournalNode>(
              (options) =>
                amplifyClient.models.ChallengeNode.listChallengeNodeByChallengeId(
                  { challengeId: challenge.id },
                  { ...options, filter: { type: { eq: 'article' } } },
                ),
              { limit: 250 },
            )
            allNodes.push(...nodes)
          }
        }),
      )
      return buildJournal(
        articles,
        challenges.filter(
          (c) =>
            c.isVisible !== false ||
            records.some((r) => r.challengeId === c.id),
        ),
        records.filter((r) => r.userId === userId),
        allNodes,
      )
    },
  })
}
