import { defineFunction } from '@aws-amplify/backend'

export const moderateImage = defineFunction({
    name: 'moderate-image',
    timeoutSeconds: 60,
})