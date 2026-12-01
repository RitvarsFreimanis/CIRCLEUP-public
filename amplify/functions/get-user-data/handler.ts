import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'
import { collectUserData } from './collect-user-data'

import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/get-user-data'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any

export const handler = async (event: any) => {
  const groups = event.identity?.groups || []
  if (!groups.includes('admin'))
    return { success: false, error: 'Not authorized. Admin access required.' }
  const projectId = event.arguments?.projectId?.trim()
  if (!projectId) return { success: false, error: 'Project Id is required' }
  return collectUserData(models, projectId)
}
