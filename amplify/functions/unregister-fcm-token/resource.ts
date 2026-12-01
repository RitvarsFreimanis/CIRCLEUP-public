import { defineFunction } from '@aws-amplify/backend'

export const unregisterFCMToken = defineFunction({
  name: 'unregister-fcm-token',
  resourceGroupName: 'data',
})
