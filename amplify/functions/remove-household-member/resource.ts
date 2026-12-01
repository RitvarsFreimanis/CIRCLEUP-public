import { defineFunction } from '@aws-amplify/backend'

export const removeHouseholdMember = defineFunction({
  name: 'remove-household-member',
  resourceGroupName: 'data',
})
