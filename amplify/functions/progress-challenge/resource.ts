import { defineFunction } from '@aws-amplify/backend'

export const progressChallenge = defineFunction({
  name: 'progress-challenge',
  resourceGroupName: 'data',
  timeoutSeconds: 30,
})
