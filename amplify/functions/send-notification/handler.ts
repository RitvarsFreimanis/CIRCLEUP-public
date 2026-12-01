import { PublishCommand, SNSClient } from '@aws-sdk/client-sns'

const snsClient = new SNSClient({ region: 'eu-west-3' })

export const handler = async (event: any) => {
  const { userId, title, body, data } = event.arguments

  console.log(`[SEND_NOTIFICATION] Sending to userId: ${userId}`)

  try {
    if (!userId || !title || !body) {
      return { success: false, error: 'userId, title, and body are required' }
    }

    const topicName = `user-${userId.replace(/[^a-zA-Z0-9_-]/g, '_')}-tasks`
    // Construct the topic ARN from the known region and account
    // SNS topics are in eu-west-3
    const topicArn = `arn:aws:sns:eu-west-3:YOUR_AWS_ACCOUNT_ID:${topicName}`

    const fcmPayload = {
      notification: {
        title,
        body,
      },
      data: data ? JSON.parse(data) : {},
    }

    const message = {
      default: body,
      GCM: JSON.stringify(fcmPayload),
    }

    await snsClient.send(
      new PublishCommand({
        TopicArn: topicArn,
        Message: JSON.stringify(message),
        MessageStructure: 'json',
      }),
    )

    console.log('[SEND_NOTIFICATION] Message published successfully')

    return { success: true, error: null }
  } catch (error) {
    console.error('[SEND_NOTIFICATION] Error:', error)
    return {
      success: false,
      error: (error as Error).message || 'Unknown error',
    }
  }
}
