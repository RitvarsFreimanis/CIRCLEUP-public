import { defineFunction } from '@aws-amplify/backend'

export const sendAnnouncement = defineFunction({
  name: 'send-announcement',
  resourceGroupName: 'data',
  timeoutSeconds: 120,
})
