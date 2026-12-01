import { defineFunction } from '@aws-amplify/backend'

export const awardBadges = defineFunction({
  name: 'award-badges',
  resourceGroupName: 'data',
  timeoutSeconds: 30,
})
