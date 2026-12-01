import { defineFunction } from '@aws-amplify/backend'

export const manageGroupMember = defineFunction({
  name: 'manage-group-member',
  resourceGroupName: 'data',
})
