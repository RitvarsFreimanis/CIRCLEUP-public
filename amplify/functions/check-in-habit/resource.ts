import { defineFunction } from '@aws-amplify/backend'

export const checkInHabit = defineFunction({
  name: 'check-in-habit',
  resourceGroupName: 'data',
  timeoutSeconds: 30,
})
