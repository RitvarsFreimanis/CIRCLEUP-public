import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'
import {
  DeleteEndpointCommand,
  ListSubscriptionsByTopicCommand,
  SNSClient,

  UnsubscribeCommand
} from '@aws-sdk/client-sns'
import type { Subscription } from '@aws-sdk/client-sns';

import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/unregister-fcm-token'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any
const snsClient = new SNSClient({ region: 'eu-west-3' })

export const handler = async (event: any) => {
  const { token } = event.arguments
  const userId = event.identity.sub

  console.log(
    `[UNREGISTER_FCM_TOKEN] Unregistering token for userId: ${userId}`,
  )

  try {
    if (!token) {
      console.log('[UNREGISTER_FCM_TOKEN] No token provided')
      return { success: true, error: null }
    }

    const { data: userTokens } = await models.FCMToken.list({
      filter: { userId: { eq: userId } },
      limit: 10000000,
    })

    if (!userTokens || userTokens.length === 0) {
      console.log('[UNREGISTER_FCM_TOKEN] No tokens found for user')
      return { success: true, error: null }
    }

    console.log(
      `[UNREGISTER_FCM_TOKEN] Cleaning up ${userTokens.length} token(s) for user`,
    )

    for (const fcmToken of userTokens) {
      await cleanupToken(fcmToken)
    }

    console.log('[UNREGISTER_FCM_TOKEN] Successfully unregistered')
    return { success: true, error: null }
  } catch (error) {
    console.error('[UNREGISTER_FCM_TOKEN] Error:', error)
    return {
      success: false,
      error: (error as Error).message || 'Unknown error',
    }
  }
}

async function cleanupToken(fcmToken: any) {
  if (fcmToken.snsTopicArn && fcmToken.snsEndpointArn) {
    try {
      const subscriptions = await snsClient.send(
        new ListSubscriptionsByTopicCommand({
          TopicArn: fcmToken.snsTopicArn,
        }),
      )

      const subscription = subscriptions.Subscriptions?.find(
        (sub: Subscription) => sub.Endpoint === fcmToken.snsEndpointArn,
      )

      if (
        subscription?.SubscriptionArn &&
        subscription.SubscriptionArn !== 'PendingConfirmation'
      ) {
        await snsClient.send(
          new UnsubscribeCommand({
            SubscriptionArn: subscription.SubscriptionArn,
          }),
        )
        console.log('[UNREGISTER_FCM_TOKEN] Unsubscribed from topic')
      }
    } catch (error) {
      console.warn('[UNREGISTER_FCM_TOKEN] Error unsubscribing:', error)
    }
  }

  if (fcmToken.snsEndpointArn) {
    try {
      await snsClient.send(
        new DeleteEndpointCommand({
          EndpointArn: fcmToken.snsEndpointArn,
        }),
      )
      console.log('[UNREGISTER_FCM_TOKEN] Deleted SNS endpoint')
    } catch (error) {
      console.warn('[UNREGISTER_FCM_TOKEN] Error deleting endpoint:', error)
    }
  }

  const { errors } = await models.FCMToken.delete({ id: fcmToken.id })
  if (errors?.length) {
    throw new Error(errors[0].message)
  }
  console.log('[UNREGISTER_FCM_TOKEN] Deleted FCMToken record')
}
