import { defineFunction } from '@aws-amplify/backend'

export const registerFCMToken = defineFunction({
  name: 'register-fcm-token',
  resourceGroupName: 'data',
  environment: {
    SNS_PLATFORM_APPLICATION_ARN: '',
  },
})
