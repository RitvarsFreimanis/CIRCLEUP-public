import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import type { ResourceNode } from '@/utils/challengeResources'
import {
  guaranteedPathNodes,
  mergeUnlocks,
  readUnlocks,
  resourceFromNode,
  resourceStorageKey,
} from '@/utils/challengeResources'

export function useChallengeResources(
  userId: string,
  challengeId: string,
  record: {
    currentNodeId: string
    startedAt?: string | null
    selectedHabitId?: string | null
  },
  currentNode: ResourceNode,
) {
  const key = resourceStorageKey(userId, challengeId, record.startedAt)
  const [, setRevision] = useState(0)
  const graph = useQuery({
    queryKey: ['challenge-resource-graph', challengeId],
    enabled: !!userId && !!challengeId,
    staleTime: 60_000,
    queryFn: async () => {
      const [challenge, nodes] = await Promise.all([
        amplifyClient.models.Challenge.get({ id: challengeId }),
        listAll<ResourceNode>(amplifyClient.models.ChallengeNode.list, {
          filter: { challengeId: { eq: challengeId } },
          limit: 250,
        }),
      ])
      if (challenge.errors?.length) throw new Error(challenge.errors[0].message)
      return { startId: challenge.data?.startNodeId || '', nodes }
    },
  })
  const inferred = graph.data
    ? guaranteedPathNodes(
        graph.data.nodes,
        graph.data.startId,
        record.currentNodeId,
      )
    : []
  const direct = resourceFromNode(currentNode)
  // Saved selectedHabitId is authoritative evidence the habit selection was reached.
  const unlocked = mergeUnlocks(
    readUnlocks(key),
    inferred.flatMap((node) => {
      const r = resourceFromNode(node)
      return r ? [r] : []
    }),
    direct ? [direct] : [],
    record.selectedHabitId ? [{ type: 'habit_selection', code: '' }] : [],
  )
  const serialized = JSON.stringify(unlocked)
  useEffect(() => {
    try {
      // Merge again to preserve visits recorded by another tab.
      const value = JSON.stringify(
        mergeUnlocks(readUnlocks(key), JSON.parse(serialized)),
      )
      if (localStorage.getItem(key) !== value) {
        localStorage.setItem(key, value)
        window.dispatchEvent(new Event('circleup:resource-unlocked'))
      }
    } catch {
      /* Available for this visit even if storage is disabled. */
    }
  }, [key, serialized])
  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1)
    window.addEventListener('storage', refresh)
    window.addEventListener('circleup:resource-unlocked', refresh)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('circleup:resource-unlocked', refresh)
    }
  }, [])
  return { unlocked, isError: graph.isError, refetch: graph.refetch }
}
