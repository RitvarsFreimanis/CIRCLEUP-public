import { defineFunction } from '@aws-amplify/backend'

export const translateText = defineFunction({
    name: 'translate-text',
    entry: './handler.ts',
})