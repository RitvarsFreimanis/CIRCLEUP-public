import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs'

import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/manage-smartbins'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>({
  authMode: 'identityPool',
})

const sqsClient = new SQSClient({
  region: process.env.AWS_REGION,
})

const models = client.models as any

type SmartBinCategory =
  | 'General'
  | 'Food'
  | 'Electronics'
  | 'Textile'
  | 'Packaging'

type CleanupRange = 'hour' | 'day' | 'week' | 'all'

interface SmartBinInput {
  id?: string
  householdId: string
  name: string
  category?: SmartBinCategory
}

interface SmartBinUpdateInput extends SmartBinInput {
  id: string
}

export const handler = async (event: any) => {
  const { operation, input, id } = event.arguments
  const userId = event.identity.sub

  try {
    const { data: userProfile, errors: userErrors } =
      await models.UserProfile.get({ id: userId })

    if (userErrors || !userProfile) {
      return { success: false, error: 'User profile not found', data: null }
    }

    const userHouseholdId = userProfile.householdId

    if (!userHouseholdId) {
      return {
        success: false,
        error: 'User is not part of a household',
        data: null,
      }
    }

    switch (operation) {
      case 'LIST': {
        const { data: smartbins, errors } = await models.SmartBin.list({
          filter: { householdId: { eq: userHouseholdId } },
          limit: 10000000,
        })

        if (errors) {
          return {
            success: false,
            error: errors.map((e: any) => e.message).join(', '),
            data: null,
          }
        }

        return { success: true, error: null, data: smartbins }
      }

      case 'CREATE': {
        const parsedInput: SmartBinInput =
          typeof input === 'string' ? JSON.parse(input) : input

        if (parsedInput.householdId !== userHouseholdId) {
          return {
            success: false,
            error: 'Cannot create SmartBin for a different household',
            data: null,
          }
        }

        const { data: smartbin, errors } = await models.SmartBin.create({
          ...(parsedInput.id && { id: parsedInput.id }),
          householdId: parsedInput.householdId,
          name: parsedInput.name,
          category: parsedInput.category,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })

        if (errors) {
          const errorMessage = errors.map((e: any) => e.message).join(', ')
          const isDuplicate = errorMessage
            .toLowerCase()
            .includes('conditional request failed')

          return {
            success: false,
            error: isDuplicate
              ? 'This bin ID is already registered to another household'
              : errorMessage,
            data: null,
          }
        }

        return {
          success: true,
          error: null,
          data: JSON.stringify(smartbin),
        }
      }

      case 'UPDATE': {
        const parsedInput: SmartBinUpdateInput =
          typeof input === 'string' ? JSON.parse(input) : input

        const { data: existingBin } = await models.SmartBin.get({
          id: parsedInput.id,
        })

        if (!existingBin) {
          return { success: false, error: 'SmartBin not found', data: null }
        }

        if (existingBin.householdId !== userHouseholdId) {
          return {
            success: false,
            error: 'Not authorized',
            data: null,
          }
        }

        const { data: smartbin, errors } = await models.SmartBin.update({
          id: parsedInput.id,
          name: parsedInput.name,
          category: parsedInput.category,
          updatedAt: new Date().toISOString(),
        })

        if (errors) {
          return {
            success: false,
            error: errors.map((e: any) => e.message).join(', '),
            data: null,
          }
        }

        return {
          success: true,
          error: null,
          data: JSON.stringify(smartbin),
        }
      }

      case 'DELETE': {
        const parsedInput =
          typeof input === 'string' ? JSON.parse(input) : input || {}

        const deleteData = parsedInput?.deleteData ?? false

        const { data: existingBin } = await models.SmartBin.get({ id })

        if (!existingBin) {
          return { success: false, error: 'SmartBin not found', data: null }
        }

        if (existingBin.householdId !== userHouseholdId) {
          return {
            success: false,
            error: 'Not authorized',
            data: null,
          }
        }

        const { errors } = await models.SmartBin.delete({ id })

        if (errors) {
          return {
            success: false,
            error: errors.map((e: any) => e.message).join(', '),
            data: null,
          }
        }

        // 🔥 only send cleanup if requested
        if (deleteData) {
          await sqsClient.send(
            new SendMessageCommand({
              QueueUrl: env.SMARTBIN_CLEANUP_QUEUE_URL,
              MessageBody: JSON.stringify({
                binID: id,
                range: 'all',
              }),
            }),
          )
        }

        return {
          success: true,
          error: null,
          data: JSON.stringify({
            id,
            cleanupQueued: deleteData,
          }),
        }
      }

      case 'CLEANUP_DATA': {
        const parsedInput =
          typeof input === 'string' ? JSON.parse(input) : input || {}

        const range: CleanupRange = parsedInput.range || 'all'

        const { data: existingBin } = await models.SmartBin.get({ id })

        if (!existingBin) {
          return { success: false, error: 'SmartBin not found', data: null }
        }

        if (existingBin.householdId !== userHouseholdId) {
          return {
            success: false,
            error: 'Not authorized',
            data: null,
          }
        }

        await sqsClient.send(
          new SendMessageCommand({
            QueueUrl: env.SMARTBIN_CLEANUP_QUEUE_URL,
            MessageBody: JSON.stringify({
              binID: id,
              range,
            }),
          }),
        )

        return {
          success: true,
          error: null,
          data: JSON.stringify({
            id,
            cleanupQueued: true,
            range,
          }),
        }
      }

      default:
        return {
          success: false,
          error: `Unknown operation: ${operation}`,
          data: null,
        }
    }
  } catch (error) {
    console.error('Manage smartbins error:', error)

    return {
      success: false,
      error: (error as Error).message || 'Unknown error',
      data: null,
    }
  }
}