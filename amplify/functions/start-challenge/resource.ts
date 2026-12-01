import { defineFunction } from '@aws-amplify/backend'

export const startChallenge = defineFunction({
  name: 'start-challenge',
  resourceGroupName: 'data',
})
