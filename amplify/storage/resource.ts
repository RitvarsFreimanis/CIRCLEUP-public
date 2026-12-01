import { defineStorage } from '@aws-amplify/backend'

export const storage = defineStorage({
  name: 'circleUpStorage',
  access: (allow) => ({
    'stories/*': [allow.authenticated.to(['read', 'write', 'delete'])],
    'userdata/*': [allow.authenticated.to(['read', 'write', 'delete'])],
    'content/*': [allow.authenticated.to(['read', 'write', 'delete'])],
    'groups/*': [allow.authenticated.to(['read', 'write', 'delete'])],
  }),
})
