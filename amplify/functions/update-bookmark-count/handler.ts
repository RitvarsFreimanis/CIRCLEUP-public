import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'

import { sendPushNotification } from '../_shared/send-push-notification'
import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/update-bookmark-count'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any

type BookmarkAction = 'bookmark' | 'unbookmark'

interface HandlerEvent {
  arguments: {
    storyId: string
    action: BookmarkAction
  }
  identity: {
    sub: string
  }
}

interface BookmarkCountResult {
  success: boolean
  error?: string
  newCount?: number
  storyOwnerId?: string
}

type UserProfileListResponse = {
  data: Array<Schema['UserProfile']['type']>
  nextToken?: string | null
  errors?: Array<any>
}

async function calculateBookmarkCount(storyId: string): Promise<number> {
  let count = 0
  let token: string | null | undefined = null

  do {
    const response: UserProfileListResponse =
      await models.UserProfile.list({
        nextToken: token || undefined,
        limit: 10000000,
      })

    if (response.data) {
      for (const profile of response.data) {
        if (profile.savedPosts?.includes(storyId)) {
          count++
        }
      }
    }

    token = response.nextToken
  } while (token)

  return count
}

export const handler = async (
  event: HandlerEvent,
): Promise<BookmarkCountResult> => {
  const { storyId, action } = event.arguments
  const userId = event.identity.sub

  try {
    const { data: story, errors: storyErrors } = await models.Story.get({
      id: storyId,
    })

    if (storyErrors || !story) {
      return {
        success: false,
        error: 'Story not found',
      }
    }

    const newCount = await calculateBookmarkCount(storyId)

    const { errors: updateErrors } = await models.Story.update({
      id: storyId,
      bookmarkCount: newCount,
    })

    if (updateErrors) {
      console.error('Failed to update bookmark count:', updateErrors)
      return {
        success: false,
        error: 'Failed to update bookmark count',
      }
    }

    console.log(
      `[BOOKMARK] Story ${storyId} ${action}ed by user ${userId}. New count: ${newCount}`,
    )

    await client.mutations.awardBadges({
      userId,
      context: 'bookmark_given',
    })

    if (action === 'bookmark' && story.owner) {
      await client.mutations.awardBadges({
        userId: story.owner,
        context: 'bookmark_received',
      })

      if (story.owner !== userId) {
        const storyTitle =
          story.title.length > 30
            ? story.title.substring(0, 30) + '...'
            : story.title

        await sendPushNotification(
          story.owner,
          'Someone bookmarked your story!',
          `Your story "${storyTitle}" was bookmarked`,
          { type: 'bookmark', storyId },
        )
      }
    }

    return {
      success: true,
      newCount,
      storyOwnerId: story.owner,
    }
  } catch (error) {
    console.error('Update bookmark count error:', error)
    return {
      success: false,
      error: (error as Error).message || 'Unknown error',
    }
  }
}
