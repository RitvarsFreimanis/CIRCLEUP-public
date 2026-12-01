import { defineFunction } from '@aws-amplify/backend'

export const updateBookmarkCount = defineFunction({
  name: 'update-bookmark-count',
  resourceGroupName: 'data',
})
