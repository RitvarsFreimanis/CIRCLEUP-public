import { defineFunction } from '@aws-amplify/backend'

export const deleteUserProfile = defineFunction({
  name: 'delete-user-profile',
  resourceGroupName: 'data',
  timeoutSeconds: 120,
  environment: {
    AMPLIFY_AUTH_USERPOOL_ID: '',
  },
})
