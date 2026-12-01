import type { ChallengeCategory } from './challenge'

export interface UserChallengeData {
  id: string
  category: ChallengeCategory
  current_node_id?: string
  stage?: number
  task_progress?: Array<UserTaskProgress>
  active: boolean
  quiz_attempts?: Array<UserQuizAttempt>
  lca_responses?: Array<LCAEntry>
}

export interface LCAEntry {
  id: string
  category: string
  waste_type: string
  options: { grown: string; frozen?: string }
  amount: number
  co2: number
}

export interface UserQuizAttempt {
  score: number
  date: string
  nodeId?: string
  contentCode?: string
  questionResults?: Array<{ questionIndex: number; correct: boolean }>
}

export interface UserTaskProgress {
  taskCode: string
  taskCountry: string
  completedSteps: number
  completed: boolean
}
