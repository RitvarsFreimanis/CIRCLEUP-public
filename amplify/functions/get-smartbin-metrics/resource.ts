import { defineFunction } from '@aws-amplify/backend'

export const getSmartbinMetrics = defineFunction({
  name: 'get-smartbin-metrics',
  resourceGroupName: 'data',
  runtime: 18,
})
