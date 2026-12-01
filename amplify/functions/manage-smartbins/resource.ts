import { defineFunction } from '@aws-amplify/backend'

export const manageSmartbins = defineFunction({
  name: 'manage-smartbins',
  resourceGroupName: 'data',
  timeoutSeconds: 60,
})
