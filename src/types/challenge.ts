export type ChallengeNodeType =
  | 'task'
  | 'article'
  | 'quiz'
  | 'diagnostic_quiz'
  | 'ile'
  | 'map'
  | 'habit_selection'
  | 'commitment'

export type ChallengeCategory = 'Food' | 'Electronics' | 'Textile' | 'Packaging'

export type NodeTransitions = Array<NodeTransition>

export type NodeTransition = {
  condition: {
    type: 'always' | 'equal' | 'never'
    keyName?: string
    keyValue?: string
  }
  targetNodeId: string
  label?: string
  setStage?: number
  allowBackNavigation?: boolean
}

export interface ValidationResult {
  valid: boolean
  canProgress: boolean
  metadata: { score: number }
}
