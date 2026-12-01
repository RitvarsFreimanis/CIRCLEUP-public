import { jsonArray } from '@/utils/experience'

export interface ResourceNode {
  id: string
  type?: string | null
  contentCode: string
  transitions?: unknown
}
export interface ResourceUnlock {
  type: 'ile' | 'map' | 'habit_selection'
  code: string
}
export function resourceFromNode(
  node: ResourceNode,
): ResourceUnlock | undefined {
  if (
    node.type === 'ile' ||
    node.type === 'map' ||
    node.type === 'habit_selection'
  )
    return { type: node.type, code: node.contentCode }
}

// Only infer nodes that occur on EVERY possible route to the saved current node.
// This avoids unlocking resources on unvisited alternative branches.
export function guaranteedPathNodes(
  nodes: ResourceNode[],
  startId: string,
  currentId: string,
): ResourceNode[] {
  const map = new Map(nodes.map((n) => [n.id, n]))
  if (!map.has(startId) || !map.has(currentId)) return []
  const edges = new Map(
    nodes.map((n) => [
      n.id,
      jsonArray(n.transitions).flatMap((t) => {
        const v = t as {
          targetNodeId?: string
          condition?: { type?: string }
        } | null
        return v?.targetNodeId &&
          v.condition?.type !== 'never' &&
          map.has(v.targetNodeId)
          ? [v.targetNodeId]
          : []
      }),
    ]),
  )
  const reaches = (excluded?: string) => {
    const seen = new Set<string>()
    const queue = [startId]
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i]
      if (id === excluded || seen.has(id)) continue
      if (id === currentId) return true
      seen.add(id)
      queue.push(...(edges.get(id) || []))
    }
    return false
  }
  if (!reaches()) return [map.get(currentId)!]
  return nodes.filter((node) => !reaches(node.id))
}
export function mergeUnlocks(...groups: ResourceUnlock[][]): ResourceUnlock[] {
  return [
    ...new Map(
      groups.flat().map((item) => [`${item.type}:${item.code}`, item]),
    ).values(),
  ]
}
export function resourceStorageKey(
  userId: string,
  challengeId: string,
  startedAt?: string | null,
) {
  return `circleup:resources:${userId}:${challengeId}:${startedAt || 'legacy'}`
}
export function readUnlocks(key: string): ResourceUnlock[] {
  try {
    return jsonArray(localStorage.getItem(key)).filter(
      (item): item is ResourceUnlock => {
        if (!item || typeof item !== 'object') return false
        const v = item as ResourceUnlock
        return (
          ['ile', 'map', 'habit_selection'].includes(v.type) &&
          typeof v.code === 'string'
        )
      },
    )
  } catch {
    return []
  }
}
