import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'
import {
  CreatePlatformEndpointCommand,
  CreateTopicCommand,
  SNSClient,
  SubscribeCommand,
} from '@aws-sdk/client-sns'

import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/register-fcm-token'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any
const snsClient = new SNSClient({ region: 'eu-west-3' })

export const handler = async (event: any) => {
  const { token } = event.arguments
  const userId = event.identity.sub

  console.log(`[REGISTER_FCM_TOKEN] Registering token for userId: ${userId}`)

  try {
    if (!token) {
      return { success: false, error: 'Token is required' }
    }

    // Check if token already registered for this user
    const { data: existingTokens } = await models.FCMToken.list({
      filter: { token: { eq: token }, userId: { eq: userId } },
      limit: 10000000,
    })

    if (existingTokens && existingTokens.length > 0) {
      console.log('[REGISTER_FCM_TOKEN] Token already registered, updating')
      // Token already exists — ensure SNS resources are up to date
      const existing = existingTokens[0]
      if (existing.snsEndpointArn && existing.snsTopicArn) {
        return { success: true, error: null }
      }
    }

    // Create/get user SNS topic (idempotent)
    const topicName = `user-${userId.replace(/[^a-zA-Z0-9_-]/g, '_')}-tasks`
    const topicResult = await snsClient.send(
      new CreateTopicCommand({ Name: topicName }),
    )
    const topicArn = topicResult.TopicArn

    console.log(`[REGISTER_FCM_TOKEN] Topic ARN: ${topicArn}`)

    // Create platform endpoint for this FCM token
    const platformAppArn = env.SNS_PLATFORM_APPLICATION_ARN
    const endpointResult = await snsClient.send(
      new CreatePlatformEndpointCommand({
        PlatformApplicationArn: platformAppArn,
        Token: token,
      }),
    )
    const endpointArn = endpointResult.EndpointArn

    console.log(`[REGISTER_FCM_TOKEN] Endpoint ARN: ${endpointArn}`)

    // Subscribe endpoint to user topic
    await snsClient.send(
      new SubscribeCommand({
        TopicArn: topicArn,
        Protocol: 'application',
        Endpoint: endpointArn,
      }),
    )

    console.log('[REGISTER_FCM_TOKEN] Subscribed endpoint to topic')

    // Save or update FCMToken record
    if (existingTokens && existingTokens.length > 0) {
      await models.FCMToken.update({
        id: existingTokens[0].id,
        snsEndpointArn: endpointArn,
        snsTopicArn: topicArn,
      })
    } else {
      await models.FCMToken.create({
        token,
        userId,
        snsEndpointArn: endpointArn,
        snsTopicArn: topicArn,
      })
    }

    console.log('[REGISTER_FCM_TOKEN] FCMToken record saved')

    return { success: true, error: null }
  } catch (error) {
    console.error('[REGISTER_FCM_TOKEN] Error:', error)
    return {
      success: false,
      error: (error as Error).message || 'Unknown error',
    }
  }
}
