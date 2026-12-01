import { PublishCommand, SNSClient } from '@aws-sdk/client-sns'

const snsClient = new SNSClient({ region: 'eu-west-3' })

export async function sendPushNotification(
  userId: string,
  title: string,
  body: string,
  data: Record<string, string> = {},
): Promise<boolean> {
  try {
    const topicName = `user-${userId.replace(/[^a-zA-Z0-9_-]/g, '_')}-tasks`
    const topicArn = `arn:aws:sns:eu-west-3:YOUR_AWS_ACCOUNT_ID:${topicName}`

    await snsClient.send(
      new PublishCommand({
        TopicArn: topicArn,
        Message: JSON.stringify({
          default: body,
          GCM: JSON.stringify({
            notification: { title, body },
            data,
          }),
        }),
        MessageStructure: 'json',
      }),
    )
    return true
  } catch (error) {
    console.warn(`Failed to send push notification to ${userId}:`, error)
    return false
  }
}
