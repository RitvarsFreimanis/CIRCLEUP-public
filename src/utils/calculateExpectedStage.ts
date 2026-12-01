import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'

function buildParentMap(
  nodeMap: Map<string, any>,
): Map<string, { parentId: string; transition: any }> {
  const parentMap = new Map<string, { parentId: string; transition: any }>()

  for (const [id, node] of nodeMap) {
    let transitions: Array<any> = []
    try {
      transitions =
        typeof node.transitions === 'string'
          ? JSON.parse(node.transitions)
          : Array.isArray(node.transitions)
            ? node.transitions
            : []
    } catch (e) {
      continue
    }

    for (const tr of transitions) {
      if (tr.targetNodeId && !parentMap.has(tr.targetNodeId)) {
        parentMap.set(tr.targetNodeId, { parentId: id, transition: tr })
      }
    }
  }

  return parentMap
}

function findStageFromParents(
  nodeId: string,
  parentMap: Map<string, { parentId: string; transition: any }>,
  visited = new Set<string>(),
): number {
  if (visited.has(nodeId)) return 0
  visited.add(nodeId)

  const entry = parentMap.get(nodeId)
  if (!entry) return 0

  if (entry.transition.setStage != null) {
    return entry.transition.setStage
  }

  return findStageFromParents(entry.parentId, parentMap, visited)
}
