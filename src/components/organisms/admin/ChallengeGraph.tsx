import {
  Background,
  Controls,
  MarkerType,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from '@xyflow/react'
import dagre from 'dagre'
import { useCallback, useEffect } from 'react'

import type { NodeTransitions } from '@/types/challenge'
import type { Connection, Edge, Node } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { Schema } from 'amplify/data/resource'
import { useChallengeHabits } from '@/hooks/useChallengeProgress'

type ChallengeNode = Schema['ChallengeNode']['type']

interface ChallengeGraphProps {
  nodesData: Array<ChallengeNode>
  startNodeId?: string
  challengeId?: string
  onNodeSelect: (nodeId: string | null) => void
  onConnect: (sourceId: string, targetId: string) => void
}

const nodeWidth = 180
const nodeHeight = 80

const getLayoutedElements = (nodes: Array<Node>, edges: Array<Edge>) => {
  const dagreGraph = new dagre.graphlib.Graph()
  dagreGraph.setDefaultEdgeLabel(() => ({}))
  dagreGraph.setGraph({ rankdir: 'TB' })

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight })
  })

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target)
  })

  dagre.layout(dagreGraph)

  const newNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id)
    return {
      ...node,
      targetPosition: Position.Top,
      sourcePosition: Position.Bottom,
      // We are shifting the dagre node position (anchor=center center) to the top left
      // so it matches the React Flow node anchor point (top left).
      position: {
        x: nodeWithPosition.x - nodeWidth / 2,
        y: nodeWithPosition.y - nodeHeight / 2,
      },
      style: { ...node.style, width: nodeWidth },
    }
  })

  return { nodes: newNodes, edges }
}

export function ChallengeGraph({
  nodesData,
  startNodeId,
  challengeId,
  onNodeSelect,
  onConnect,
}: ChallengeGraphProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])

  const hasHabitSelectionNode = nodesData.some(
    (n) => n.type === 'habit_selection',
  )
  const { data: challengeHabits } = useChallengeHabits(challengeId || '', {
    enabled: hasHabitSelectionNode && !!challengeId,
  })

  useEffect(() => {
    const rfNodes: Array<Node> = []
    const rfEdges: Array<Edge> = []

    // 1. Convert Data to ReactFlow format (without position first)
    nodesData.forEach((node) => {
      rfNodes.push({
        id: node.id,
        data: {
          nodeId: node.id,
          label: (
            <div className="relative flex flex-col items-center">
              {node.type != 'map' && node.type != 'habit_selection' && (
                <span className="font-bold text-[11px] leading-tight">
                  {node.contentCode}
                </span>
              )}
              <span className="text-[9px] text-gray-400">{node.type}</span>
              <span className="text-[8px] bg-gray-100 px-1 py-0.5 mt-1 rounded font-mono text-gray-500 overflow-hidden text-ellipsis whitespace-nowrap w-24 text-center">
                {node.id}
              </span>
            </div>
          ),
        },
        position: { x: 0, y: 0 },
        style: {
          background:
            node.type === 'dashboard'
              ? '#faf5ff'
              : node.id === startNodeId
                ? '#f0fdf4'
                : 'white',
          border:
            node.type === 'dashboard'
              ? '2px solid #a855f7'
              : node.id === startNodeId
                ? '2px solid #22c55e'
                : '1px solid #e2e8f0',
          padding: '8px 4px',
          borderRadius: 8,
          fontSize: 12,
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
        },
      })

      let transitions: NodeTransitions = []
      try {
        transitions =
          typeof node.transitions === 'string'
            ? (JSON.parse(node.transitions) as NodeTransitions)
            : (node.transitions as NodeTransitions)
      } catch (e) {}

      transitions.forEach((tr, i) => {
        if (typeof tr.targetNodeId === 'string' && tr.targetNodeId !== '') {
          const targetNode = nodesData.find((n) => n.id === tr.targetNodeId)
          const allowsReturn =
            targetNode?.previousNodeId === node.id && tr.allowBackNavigation

          const isNeverTransition = tr.condition.type === 'never'

          const habitTitle =
            node.type === 'habit_selection' &&
            tr.condition.type === 'equal' &&
            tr.condition.keyValue
              ? (challengeHabits?.find(
                  (h) => h.habitId === tr.condition.keyValue,
                )?.habitTitle ?? tr.condition.keyValue)
              : undefined

          const conditionLabel =
            tr.condition.type === 'always'
              ? ''
              : tr.condition.type === 'never'
                ? 'one-way backwards'
                : tr.condition.type === 'equal'
                  ? habitTitle || tr.label || tr.condition.keyValue || 'equal'
                  : tr.condition.keyName +
                    ' ' +
                    tr.condition.type +
                    ' ' +
                    tr.condition.keyValue

          const stageLabel =
            tr.setStage !== undefined && tr.setStage !== null
              ? `Stage ${tr.setStage}`
              : ''

          const baseLabel = [conditionLabel, stageLabel]
            .filter(Boolean)
            .join('\n')

          rfEdges.push({
            id: `${node.id}-${tr.targetNodeId}-${i}`,
            source: node.id,
            target: tr.targetNodeId,
            label: baseLabel,
            type: 'smoothstep',
            markerEnd: isNeverTransition
              ? undefined
              : {
                  type: MarkerType.ArrowClosed,
                  color: allowsReturn ? '#f97316' : '#94a3b8',
                },
            markerStart: isNeverTransition
              ? {
                  type: MarkerType.ArrowClosed,
                  color: '#3b82f6',
                }
              : allowsReturn
                ? {
                    type: MarkerType.ArrowClosed,
                    color: '#f97316',
                  }
                : undefined,
            style: {
              stroke: isNeverTransition
                ? allowsReturn
                  ? '#3b82f6'
                  : '#94a3b8'
                : allowsReturn
                  ? '#f97316'
                  : '#94a3b8',
              strokeWidth: 2,
              strokeDasharray: isNeverTransition && !allowsReturn && 5.5,
            },
            labelStyle: {
              fontSize: 10,
              fill: isNeverTransition
                ? '#2563eb'
                : allowsReturn
                  ? '#ea580c'
                  : '#64748b',
              fontWeight: isNeverTransition || allowsReturn ? 'bold' : 'normal',
            },
          })
        }
      })
    })

    // 2. Apply Dagre Layout
    const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(
      rfNodes,
      rfEdges,
    )

    setNodes(layoutedNodes)
    setEdges(layoutedEdges)
  }, [nodesData, startNodeId, challengeHabits, setNodes, setEdges])

  const onConnectInternal = useCallback(
    (params: Connection) => {
      if (params.source && params.target) {
        onConnect(params.source, params.target)
      }
    },
    [onConnect],
  )

  // Handle Selection
  const onSelectionChange = useCallback(
    // eslint-disable-next-line no-shadow
    ({ nodes }: { nodes: Array<Node> }) => {
      if (nodes.length > 0) {
        onNodeSelect(nodes[0].id)
      } else {
        onNodeSelect(null)
      }
    },
    [onNodeSelect],
  )

  return (
    <div style={{ height: '100%' }} className="relative">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnectInternal}
        onSelectionChange={onSelectionChange}
        fitView
      >
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  )
}
