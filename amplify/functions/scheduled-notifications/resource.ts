import { defineFunction } from '@aws-amplify/backend'

export const scheduledNotifications = defineFunction({
  name: 'scheduled-notifications',
  resourceGroupName: 'data',
  timeoutSeconds: 300,
})
