import type { Schema } from 'amplify/data/resource'
import type { NodeTransitions } from '@/types/challenge'
import type { LCAEntry, UserQuizAttempt } from '@/types/userdata'

export interface LcaRequest {
  id: string
  nodeId: string
  context: 'task' | 'completion'
  createdAt: string
}


export type ChallengeLoaderData = {
  challengeTitle: string
  outstandingLcaRequests: LcaRequest[]
  country: string
  userChallengeData: Schema['UserChallengeData']['type'] & {
    lcaResponses: Array<LCAEntry>
    quizAttempts: Array<UserQuizAttempt>
  }
  currentNode: Schema['ChallengeNode']['type'] & {
    transitions: NodeTransitions
  }
  canGoBack: boolean
  readOnly: boolean
}
