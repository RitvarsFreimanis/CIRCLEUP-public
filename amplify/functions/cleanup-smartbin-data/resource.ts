import { defineFunction } from '@aws-amplify/backend'

export const cleanupSmartbinData = defineFunction({
    name: 'cleanup-smartbin-data',
    resourceGroupName: 'data',
    timeoutSeconds: 300,
})