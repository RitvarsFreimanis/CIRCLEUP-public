import { defineFunction } from '@aws-amplify/backend'

export const getUserData = defineFunction({
  name: 'get-user-data',
  timeoutSeconds: 30,
})
