import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns'

import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/send-announcement'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any
const snsClient = new SNSClient({ region: 'eu-west-3' })

export const handler = async (event: any) => {
  const { title, body, country } = event.arguments

  console.log(
    `[SEND_ANNOUNCEMENT] Sending announcement: "${title}" country: ${country || 'all'}`,
  )

  try {
    if (!title || !body) {
      return {
        success: false,
        error: 'title and body are required',
        sentCount: 0,
      }
    }

    // Get all FCMToken records to find unique user IDs
    const { data: tokens, errors } = await models.FCMToken.list({
      limit: 10000000,
    })

    if (errors) {
      throw new Error(JSON.stringify(errors))
    }

    if (!tokens || tokens.length === 0) {
      console.log('[SEND_ANNOUNCEMENT] No registered tokens found')
      return { success: true, error: null, sentCount: 0 }
    }

    // Get unique user IDs
    const userIds: string[] = Array.from(
      new Set<string>(
        (tokens as any[])
          .map((t) => String(t.userId || ''))
          .filter((id) => id.length > 0),
      ),
    )

    // If country filter provided, look up user profiles to filter
    let filteredUserIds = userIds
    if (country) {
      const userProfiles = await Promise.all(
        userIds.map(async (uid) => {
          const { data: profile } = await models.UserProfile.get({
            id: uid,
          })
          return profile
        }),
      )

      filteredUserIds = userProfiles
        .filter((profile) => profile?.country === country)
        .map((profile) => profile!.id)
    }

    console.log(
      `[SEND_ANNOUNCEMENT] Sending to ${filteredUserIds.length} users`,
    )

    const fcmPayload = {
      notification: {
        title,
        body,
      },
      data: {
        type: 'announcement',
      },
    }

    const message = {
      default: body,
      GCM: JSON.stringify(fcmPayload),
    }

    let sentCount = 0
    for (const uid of filteredUserIds) {
      const topicName = `user-${String(uid).replace(/[^a-zA-Z0-9_-]/g, '_')}-tasks`
      const topicArn = `arn:aws:sns:eu-west-3:YOUR_AWS_ACCOUNT_ID:${topicName}`

      try {
        await snsClient.send(
          new PublishCommand({
            TopicArn: topicArn,
            Message: JSON.stringify(message),
            MessageStructure: 'json',
          }),
        )
        sentCount++
      } catch (error) {
        console.warn(
          `[SEND_ANNOUNCEMENT] Failed to send to user ${uid}:`,
          error,
        )
      }
    }

    console.log(
      `[SEND_ANNOUNCEMENT] Sent to ${sentCount}/${filteredUserIds.length} users`,
    )

    return { success: true, error: null, sentCount }
  } catch (error) {
    console.error('[SEND_ANNOUNCEMENT] Error:', error)
    return {
      success: false,
      error: (error as Error).message || 'Unknown error',
      sentCount: 0,
    }
  }
}
