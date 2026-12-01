//  @ts-check

import { tanstackConfig } from '@tanstack/eslint-config'

export default [
  ...tanstackConfig,
  { ignores: ['.amplify/*', 'eslint.config.js', 'prettier.config.js'] },
]
