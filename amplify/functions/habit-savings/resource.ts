import { defineFunction } from '@aws-amplify/backend'

export const habitSavings = defineFunction({
  name: 'habit-savings',
  resourceGroupName: 'data',
  timeoutSeconds: 60,
})
