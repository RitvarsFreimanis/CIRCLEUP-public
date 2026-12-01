import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'
import { CreateTopicCommand, SNSClient } from '@aws-sdk/client-sns'
import type { Schema } from '../../data/resource'
import type { PostConfirmationTriggerHandler } from 'aws-lambda'
import { env } from '$amplify/env/post-confirmation'

const snsClient = new SNSClient({ region: 'eu-west-3' })

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)

Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any

async function isNameTaken(name: string): Promise<boolean> {
  let nextToken: string | null | undefined = undefined
  do {

    const result: any = await models.UserProfile.list({
      filter: { name: { eq: name } },
      limit: 1000,
      nextToken,
    })

    if (result.data?.length > 0) return true
    nextToken = result.nextToken
  } while (nextToken)
  return false
}

export const handler: PostConfirmationTriggerHandler = async (event) => {
  if (event.triggerSource !== 'PostConfirmation_ConfirmSignUp') {
    return event
  }

  const userId = event.request.userAttributes.sub
  const nickname = event.request.userAttributes.nickname || ''

  try {
    let finalName = nickname

    if (await isNameTaken(nickname)) {
      let counter = 1
      let isUnique = false

      while (!isUnique && counter < 100) {
        const testName = `${nickname}${counter}`
        if (!(await isNameTaken(testName))) {
          finalName = testName
          isUnique = true
        }
        counter++
      }
    }

    const { errors: createErrors } = await models.UserProfile.create({
      id: userId,
      name: finalName,
      bio: event.request.userAttributes['custom:bio'] || '',
      country: event.request.userAttributes['custom:country'] || '',
      householdId:
        event.request.userAttributes['custom:householdId'] ?? undefined,
      profilePictureName: event.request.userAttributes.profilePicture || '',
      interests: [],
      themes: [],
      savedPosts: [],
    })

    if (createErrors?.length) {
      throw new Error(
        `UserProfile creation failed: ${createErrors.map((e: any) => e.message).join(', ')}`,
      )
    }

    // Create SNS topic for push notifications (non-fatal if it fails)
    try {
      const topicName = `user-${userId.replace(/[^a-zA-Z0-9_-]/g, '_')}-tasks`
      await snsClient.send(new CreateTopicCommand({ Name: topicName }))
      console.log(`Created SNS topic: ${topicName}`)
    } catch (snsError) {
      console.warn(
        'Failed to create SNS topic (will be created lazily):',
        snsError,
      )
    }
  } catch (error) {
    console.error('Error creating user profile:', error)
    throw error
  }

  return event
}
