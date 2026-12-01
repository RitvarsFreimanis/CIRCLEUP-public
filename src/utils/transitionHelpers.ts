import type { NodeTransition, NodeTransitions } from '@/types/challenge'
import { amplifyClient } from '@/utils/amplifyClient'

/**
 * Build a map of target node IDs to their parent count
 */
export function buildTargetToParentsMap(
  allNodes: Array<any>,
): Map<string, number> {
  const map = new Map<string, number>()

  allNodes.forEach((node) => {
    let nodeTransitions: Array<any> = []
    try {
      nodeTransitions =
        typeof node.transitions === 'string'
          ? JSON.parse(node.transitions)
          : node.transitions || []
    } catch (e) {}

    nodeTransitions.forEach((t: any) => {
      if (t.targetNodeId) {
        map.set(t.targetNodeId, (map.get(t.targetNodeId) || 0) + 1)
      }
    })
  })

  return map
}

/**
 * Get the reason why back navigation should be disabled for a transition
 */
export function getDisabledReason(
  transition: NodeTransition,
  allNodes: Array<any>,
  sourceNodeType?: string,
): string | null {
  // Check if source node type doesn't support back navigation
  if (sourceNodeType === 'diagnostic_quiz') {
    return 'Back navigation disabled for this node type'
  }

  return null
}

/**
 * Check if back navigation should be allowed for a transition
 */
export function shouldAllowBackNavigation(
  transition: any,
  allNodes: Array<any>,
  sourceNodeType?: string,
): boolean {
  return getDisabledReason(transition, allNodes, sourceNodeType) === null
}

/**
 * Create a new transition with proper defaults
 */
export function createNewTransition(
  targetNodeId: string,
  sourceNodeType?: string,
): any {
  const disableBackNav =
    sourceNodeType === 'dashboard' || sourceNodeType === 'diagnostic_quiz'

  return {
    condition: { type: 'always' },
    targetNodeId,
    allowBackNavigation: !disableBackNav,
  }
}

/**
 * Validate and process transitions - auto-disable back navigation where needed
 */
export function validateAndProcessTransitions(
  transitions: NodeTransitions,
  allNodes: Array<any>,
  sourceNodeType?: string,
): NodeTransitions {
  return transitions.map((transition) => {
    if (!shouldAllowBackNavigation(transition, allNodes, sourceNodeType)) {
      return { ...transition, allowBackNavigation: false }
    }

    return transition
  })
}

/**
 * Update previousNodeId on target nodes based on allowBackNavigation
 * This should be called after saving transitions to the database
 */
export async function updateTargetNodeBacklinks(
  sourceNodeId: string,
  transitions: NodeTransitions,
): Promise<void> {
  for (const transition of transitions) {
    if (!transition.targetNodeId) continue

    if (transition.allowBackNavigation) {
      await amplifyClient.models.ChallengeNode.update({
        id: transition.targetNodeId,
        previousNodeId: sourceNodeId,
      })
    } else {
      const { data: targetNode } = await amplifyClient.models.ChallengeNode.get(
        {
          id: transition.targetNodeId,
        },
      )
      if (targetNode?.previousNodeId === sourceNodeId) {
        await amplifyClient.models.ChallengeNode.update({
          id: transition.targetNodeId,
          previousNodeId: null,
        })
      }
    }
  }
}

/**
 * Update all nodes pointing to targets with multiple parents
 * Only one parent can have backlinking enabled - preserves existing enabled backlink
 */
export async function updateMultipleParentTransitions(
  allNodes: Array<any>,
  prioritizeParentId?: string,
): Promise<void> {
  const targetToParents = buildTargetToParentsMap(allNodes)

  const targetsWithMultipleParents = Array.from(targetToParents.entries())
    .filter(([_, count]) => count > 1)
    .map(([targetId]) => targetId)

  if (targetsWithMultipleParents.length === 0) {
    return
  }

  // Find which targets the prioritized parent points to, and which it wants to backlink
  const prioritizedNodeTargets = new Set<string>()
  const prioritizedBacklinkTargets = new Set<string>()
  if (prioritizeParentId) {
    const prioritizedNode = allNodes.find((n) => n.id === prioritizeParentId)
    if (prioritizedNode) {
      let nodeTransitions: Array<any> = []
      try {
        nodeTransitions =
          typeof prioritizedNode.transitions === 'string'
            ? JSON.parse(prioritizedNode.transitions)
            : Array.isArray(prioritizedNode.transitions)
              ? prioritizedNode.transitions
              : []
      } catch (e) {}

      for (const t of nodeTransitions) {
        if (targetsWithMultipleParents.includes(t.targetNodeId)) {
          prioritizedNodeTargets.add(t.targetNodeId)
          if (t.allowBackNavigation) {
            prioritizedBacklinkTargets.add(t.targetNodeId)
          }
        }
      }
    }
  }

  // Track which parent has backlinking enabled for each target
  const targetToEnabledParent = new Map<string, string>()

  // First pass: find existing enabled backlinks
  for (const node of allNodes) {
    let nodeTransitions: Array<any> = []
    try {
      nodeTransitions =
        typeof node.transitions === 'string'
          ? JSON.parse(node.transitions)
          : Array.isArray(node.transitions)
            ? node.transitions
            : []
    } catch (e) {
      continue
    }

    for (const t of nodeTransitions) {
      if (
        targetsWithMultipleParents.includes(t.targetNodeId) &&
        t.allowBackNavigation &&
        !targetToEnabledParent.has(t.targetNodeId)
      ) {
        targetToEnabledParent.set(t.targetNodeId, node.id)
      }
    }
  }

  // Second pass: update all nodes to ensure only one parent has backlinking enabled
  for (const node of allNodes) {
    let nodeTransitions: Array<any> = []
    try {
      nodeTransitions =
        typeof node.transitions === 'string'
          ? JSON.parse(node.transitions)
          : Array.isArray(node.transitions)
            ? node.transitions
            : []
    } catch (e) {
      continue
    }

    let needsUpdate = false
    const updatedTransitions = nodeTransitions.map((t: any) => {
      if (targetsWithMultipleParents.includes(t.targetNodeId)) {
        const enabledParent = targetToEnabledParent.get(t.targetNodeId)

        // If prioritized parent wants the backlink for this target, it wins over others.
        // If it doesn't want it, fall back to normal logic (first enabled parent in DB).
        const shouldHaveBacklink =
          prioritizeParentId && prioritizedNodeTargets.has(t.targetNodeId)
            ? prioritizedBacklinkTargets.has(t.targetNodeId)
              ? prioritizeParentId == node.id
              : enabledParent === node.id
            : enabledParent === node.id

        if (t.allowBackNavigation !== shouldHaveBacklink) {
          needsUpdate = true
          return { ...t, allowBackNavigation: shouldHaveBacklink }
        }
      }
      return t
    })

    if (needsUpdate) {
      await amplifyClient.models.ChallengeNode.update({
        id: node.id,
        transitions: JSON.stringify(updatedTransitions),
      })

      // Update backlinks for these targets
      for (const transition of updatedTransitions) {
        if (targetsWithMultipleParents.includes(transition.targetNodeId)) {
          const { data: targetNode } =
            await amplifyClient.models.ChallengeNode.get({
              id: transition.targetNodeId,
            })

          if (transition.allowBackNavigation) {
            // Set backlink to this node
            if (targetNode?.previousNodeId !== node.id) {
              await amplifyClient.models.ChallengeNode.update({
                id: transition.targetNodeId,
                previousNodeId: node.id,
              })
            }
          } else {
            // Clear backlink if it was pointing to this node
            if (targetNode?.previousNodeId === node.id) {
              await amplifyClient.models.ChallengeNode.update({
                id: transition.targetNodeId,
                previousNodeId: null,
              })
            }
          }
        }
      }
    }
  }
}
