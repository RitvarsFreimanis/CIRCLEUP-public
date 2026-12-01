import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'
import {
  AdminDeleteUserCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider'
import {
  DeleteEndpointCommand,
  DeleteTopicCommand,
  ListSubscriptionsByTopicCommand,
  SNSClient,
  UnsubscribeCommand,
} from '@aws-sdk/client-sns'

import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/delete-user-profile'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any
const cognitoClient = new CognitoIdentityProviderClient({})
const snsClient = new SNSClient({ region: 'eu-west-3' })

interface DeletionResult {
  entity: string
  success: boolean
  count: number
  error?: string
}

export const handler = async (event: any) => {
  const userId = event.identity.sub
  const results: Array<DeletionResult> = []

  console.log(`[DELETE_USER_PROFILE] Starting deletion for userId: ${userId}`)

  try {
    console.log('[DELETE_USER_PROFILE] Step 1: Deleting UserChallengeData')
    try {
      const { data: userChallengeData, errors } =
        await models.UserChallengeData.list({
          filter: { userId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const record of userChallengeData) {
        await models.UserChallengeData.delete({
          userId: record.userId,
          challengeId: record.challengeId,
        })
        deletedCount++
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} UserChallengeData records`,
      )
      results.push({
        entity: 'UserChallengeData',
        success: true,
        count: deletedCount,
      })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] UserChallengeData error:', error)
      results.push({
        entity: 'UserChallengeData',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 1.5: Deleting UserHabitProgress')
    try {
      const { data: userHabitProgress, errors } =
        // @ignore Complex union type
        await models.UserHabitProgress.list({
          filter: { userId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const record of userHabitProgress) {
        await models.UserHabitProgress.delete({
          userId: record.userId,
          habitId: record.habitId,
        })
        deletedCount++
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} UserHabitProgress records`,
      )
      results.push({
        entity: 'UserHabitProgress',
        success: true,
        count: deletedCount,
      })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] UserHabitProgress error:', error)
      results.push({
        entity: 'UserHabitProgress',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    for (const modelName of ['HabitCheckIn', 'HabitSavingsLink'] as const) {
    try {
      let nextToken: string | undefined
      let deletedCount = 0
      do {
        const result = await models[modelName].list({
          filter: { userId: { eq: userId } }, limit: 250, nextToken,
        })
        if (result.errors?.length) throw new Error(result.errors[0].message)
        nextToken = result.nextToken || undefined
        for (const record of result.data || []) {
          const deleted = await models[modelName].delete({ id: record.id })
          if (deleted.errors?.length) throw new Error(deleted.errors[0].message)
          deletedCount++
        }
      } while (nextToken)
      results.push({ entity: modelName, success: true, count: deletedCount })
    } catch (error) {
      results.push({
        entity: modelName, success: false, count: 0,
        error: (error as Error).message,
      })
    }

    }

    console.log('[DELETE_USER_PROFILE] Step 2: Deleting UserTaskProgress')
    try {
      const { data: userTaskProgress, errors } =

        await models.UserTaskProgress.list({
          filter: { userId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const record of userTaskProgress) {
        await models.UserTaskProgress.delete({
          userId: record.userId,
          taskCode: record.taskCode,
          taskCountry: record.taskCountry,
          challengeId: record.challengeId,
        })
        deletedCount++
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} UserTaskProgress records`,
      )
      results.push({
        entity: 'UserTaskProgress',
        success: true,
        count: deletedCount,
      })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] UserTaskProgress error:', error)
      results.push({
        entity: 'UserTaskProgress',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 3: Deleting PersonalTaskProgress')
    try {
      const { data: personalTaskProgress, errors } =

        await models.PersonalTaskProgress.list({
          filter: { userId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const record of personalTaskProgress) {
        await models.PersonalTaskProgress.delete({
          userId: record.userId,
          personalTaskId: record.personalTaskId,
        })
        deletedCount++
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} PersonalTaskProgress records`,
      )
      results.push({
        entity: 'PersonalTaskProgress',
        success: true,
        count: deletedCount,
      })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] PersonalTaskProgress error:', error)
      results.push({
        entity: 'PersonalTaskProgress',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 4: Deleting PersonalTasks')
    try {
      const { data: personalTasks, errors } =

        await models.PersonalTask.list({
          filter: { ownerId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const task of personalTasks) {
        await models.PersonalTask.delete({ id: task.id })
        deletedCount++
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} PersonalTask records`,
      )
      results.push({
        entity: 'PersonalTask',
        success: true,
        count: deletedCount,
      })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] PersonalTask error:', error)
      results.push({
        entity: 'PersonalTask',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 5: Deleting Notes')
    try {
      const { data: notes, errors } =

        await models.Note.list({
          filter: { ownerId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const note of notes) {
        await models.Note.delete({ id: note.id })
        deletedCount++
      }

      console.log(`[DELETE_USER_PROFILE] Deleted ${deletedCount} Note records`)
      results.push({ entity: 'Note', success: true, count: deletedCount })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] Note error:', error)
      results.push({
        entity: 'Note',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 5.5: Deleting UserBadges')
    try {
      const { data: userBadges, errors } =
        // @ignore Complex union type
        await models.UserBadges.list({
          filter: { userId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const badge of userBadges) {
        await models.UserBadges.delete({ id: badge.id })
        deletedCount++
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} UserBadges records`,
      )
      results.push({
        entity: 'UserBadges',
        success: true,
        count: deletedCount,
      })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] UserBadges error:', error)
      results.push({
        entity: 'UserBadges',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 6: Deleting StoryGroups')
    try {
      const { data: userStories, errors: storiesErrors } =

        await models.Story.list({
          filter: { owner: { eq: userId } },
          limit: 10000000,
        })

      if (storiesErrors) {
        throw new Error(JSON.stringify(storiesErrors))
      }

      let deletedCount = 0
      for (const story of userStories) {
        const { data: storyGroups, errors: storyGroupErrors } =
          // @ts-ignore Complex union type
          await models.StoryGroup.list({
            filter: { storyId: { eq: story.id } },
            limit: 10000000,
          })

        if (!storyGroupErrors && storyGroups) {
          for (const sg of storyGroups) {
            await models.StoryGroup.delete({
              storyId: sg.storyId,
              groupId: sg.groupId,
            })
            deletedCount++
          }
        }
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} StoryGroup records`,
      )
      results.push({
        entity: 'StoryGroup',
        success: true,
        count: deletedCount,
      })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] StoryGroup error:', error)
      results.push({
        entity: 'StoryGroup',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 7: Deleting Stories')
    try {
      const { data: stories, errors } =
        // @ts-ignore Complex union type
        await models.Story.list({
          filter: { owner: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const story of stories) {
        await models.Story.delete({ id: story.id })
        deletedCount++
      }

      console.log(`[DELETE_USER_PROFILE] Deleted ${deletedCount} Story records`)
      results.push({ entity: 'Story', success: true, count: deletedCount })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] Story error:', error)
      results.push({
        entity: 'Story',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 8: Deleting GroupMembers')
    try {
      const { data: groupMembers, errors } =

        await models.GroupMember.list({
          filter: { userId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const groupMember of groupMembers) {
        await models.GroupMember.delete({
          userId: groupMember.userId,
          groupId: groupMember.groupId,
        })
        deletedCount++
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} GroupMember records`,
      )
      results.push({
        entity: 'GroupMember',
        success: true,
        count: deletedCount,
      })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] GroupMember error:', error)
      results.push({
        entity: 'GroupMember',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 9: Handling Groups created by user')
    try {
      const { data: createdGroups, errors } =

        await models.Group.list({
          filter: { creatorId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const group of createdGroups) {
        const { data: members } =
          // @ts-ignore Complex union type
          await models.GroupMember.list({
            filter: { groupId: { eq: group.id } },
            limit: 10000000,
          })

        if (!members || members.length === 0) {
          const { data: storyGroups } =
            // @ts-ignore Complex union type
            await models.StoryGroup.list({
              filter: { groupId: { eq: group.id } },
              limit: 10000000,
            })

          if (storyGroups) {
            for (const sg of storyGroups) {
              await models.StoryGroup.delete({
                storyId: sg.storyId,
                groupId: sg.groupId,
              })
            }
          }

          await models.Group.delete({ id: group.id })
          deletedCount++
        } else {
          const typedMembers = (members || []) as any[]

          const firstMemberId = typedMembers.find(
            (m: any) => m.userId !== userId,
          )?.userId
          if (firstMemberId) {
            await models.Group.update({
              id: group.id,
              creatorId: firstMemberId,
            })
            console.log(
              `[DELETE_USER_PROFILE] Transferred group ${group.id} to ${firstMemberId}`,
            )
          }
        }
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} empty Group records`,
      )
      results.push({
        entity: 'Group',
        success: true,
        count: deletedCount,
      })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] Group error:', error)
      results.push({
        entity: 'Group',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 10: Deleting sent Invites')
    try {
      const { data: sentInvites, errors } =

        await models.Invite.list({
          filter: { inviterId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const invite of sentInvites) {
        await models.Invite.delete({ id: invite.id })
        deletedCount++
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} sent Invite records`,
      )
      results.push({
        entity: 'Invite (sent)',
        success: true,
        count: deletedCount,
      })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] Sent Invite error:', error)
      results.push({
        entity: 'Invite (sent)',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 11: Deleting received Invites')
    try {
      const { data: receivedInvites, errors } =
        // @ts-ignore Complex union type
        await models.Invite.list({
          filter: { inviteeId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const invite of receivedInvites) {
        await models.Invite.delete({ id: invite.id })
        deletedCount++
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} received Invite records`,
      )
      results.push({
        entity: 'Invite (received)',
        success: true,
        count: deletedCount,
      })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] Received Invite error:', error)
      results.push({
        entity: 'Invite (received)',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 12: Deleting Reports')
    try {
      const { data: reports, errors } =

        await models.Report.list({
          filter: { reporterId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const report of reports) {
        await models.Report.delete({ id: report.id })
        deletedCount++
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} Report records`,
      )
      results.push({ entity: 'Report', success: true, count: deletedCount })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] Report error:', error)
      results.push({
        entity: 'Report',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log(
      '[DELETE_USER_PROFILE] Step 12.5: Deleting FCMTokens and SNS resources',
    )
    try {
      const { data: fcmTokens, errors: fcmErrors } =

        await models.FCMToken.list({
          filter: { userId: { eq: userId } },
          limit: 10000000,
        })

      if (fcmErrors) {
        throw new Error(JSON.stringify(fcmErrors))
      }

      let deletedCount = 0
      for (const fcmToken of fcmTokens || []) {
        // Delete SNS endpoint
        if (fcmToken.snsEndpointArn) {
          try {
            await snsClient.send(
              new DeleteEndpointCommand({
                EndpointArn: fcmToken.snsEndpointArn,
              }),
            )
          } catch (error) {
            console.warn(
              '[DELETE_USER_PROFILE] Error deleting SNS endpoint:',
              error,
            )
          }
        }

        await models.FCMToken.delete({ id: fcmToken.id })
        deletedCount++
      }

      // Delete user's SNS topic
      const topicName = `user-${userId.replace(/[^a-zA-Z0-9_-]/g, '_')}-tasks`
      const topicArn = `arn:aws:sns:eu-west-3:YOUR_AWS_ACCOUNT_ID:${topicName}`
      try {
        // Unsubscribe all subscriptions from the topic first
        const subscriptions = await snsClient.send(
          new ListSubscriptionsByTopicCommand({ TopicArn: topicArn }),
        )
        for (const sub of subscriptions.Subscriptions || []) {
          if (
            sub.SubscriptionArn &&
            sub.SubscriptionArn !== 'PendingConfirmation'
          ) {
            await snsClient.send(
              new UnsubscribeCommand({ SubscriptionArn: sub.SubscriptionArn }),
            )
          }
        }

        await snsClient.send(new DeleteTopicCommand({ TopicArn: topicArn }))
        console.log(`[DELETE_USER_PROFILE] Deleted SNS topic: ${topicName}`)
      } catch (error) {
        console.warn('[DELETE_USER_PROFILE] Error deleting SNS topic:', error)
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} FCMToken records`,
      )
      results.push({ entity: 'FCMToken', success: true, count: deletedCount })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] FCMToken error:', error)
      results.push({
        entity: 'FCMToken',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 12.7: Deleting NotificationLog')
    try {
      const { data: notificationLogs, errors } =
        // @ignore Complex union type
        await models.NotificationLog.list({
          filter: { oduserId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const log of notificationLogs) {
        await models.NotificationLog.delete({
          oduserId: log.oduserId,
          notificationType: log.notificationType,
        })
        deletedCount++
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} NotificationLog records`,
      )
      results.push({
        entity: 'NotificationLog',
        success: true,
        count: deletedCount,
      })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] NotificationLog error:', error)
      results.push({
        entity: 'NotificationLog',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 12.9: Handling owned Households')
    try {
      const { data: ownedHouseholds, errors } =

        await models.Household.list({
          filter: { ownerId: { eq: userId } },
          limit: 10000000,
        })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      let deletedCount = 0
      for (const household of ownedHouseholds) {
        const { data: members } =
          // @ts-ignore Complex union type
          await models.UserProfile.list({
            filter: {
              and: [
                { householdId: { eq: household.id } },
                { id: { ne: userId } },
              ],
            },
            limit: 10000000,
          })

        if (!members || members.length === 0) {
          // No other members - delete SmartBins then the household
          const { data: smartBins } =
            // @ts-ignore Complex union type
            await models.SmartBin.list({
              filter: { householdId: { eq: household.id } },
              limit: 10000000,
            })

          if (smartBins) {
            for (const bin of smartBins) {
              await models.SmartBin.delete({ id: bin.id })
            }
          }

          await models.Household.delete({ id: household.id })
          deletedCount++
        } else {
          // Transfer ownership to another member
          const newOwnerId = members[0].id
          await models.Household.update({
            id: household.id,
            ownerId: newOwnerId,
          })
          console.log(
            `[DELETE_USER_PROFILE] Transferred household ${household.id} to ${newOwnerId}`,
          )
        }
      }

      console.log(
        `[DELETE_USER_PROFILE] Deleted ${deletedCount} empty Household records`,
      )
      results.push({
        entity: 'Household',
        success: true,
        count: deletedCount,
      })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] Household error:', error)
      results.push({
        entity: 'Household',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 13: Deleting UserProfile')
    try {
      const { errors } = await models.UserProfile.delete({ id: userId })

      if (errors) {
        throw new Error(JSON.stringify(errors))
      }

      console.log('[DELETE_USER_PROFILE] Deleted UserProfile')
      results.push({ entity: 'UserProfile', success: true, count: 1 })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] UserProfile error:', error)
      results.push({
        entity: 'UserProfile',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    console.log('[DELETE_USER_PROFILE] Step 14: Deleting Cognito user')
    try {
      const userPoolId = env.AMPLIFY_AUTH_USERPOOL_ID
      const command = new AdminDeleteUserCommand({
        UserPoolId: userPoolId,
        Username: userId,
      })

      await cognitoClient.send(command)

      console.log('[DELETE_USER_PROFILE] Deleted Cognito user')
      results.push({ entity: 'Cognito User', success: true, count: 1 })
    } catch (error) {
      console.error('[DELETE_USER_PROFILE] Cognito user error:', error)
      results.push({
        entity: 'Cognito User',
        success: false,
        count: 0,
        error: (error as Error).message,
      })
    }

    const failedDeletions = results.filter((r) => !r.success)
    const totalDeleted = results.reduce((sum, r) => sum + r.count, 0)

    console.log(
      `[DELETE_USER_PROFILE] Completed deletion for userId: ${userId}`,
    )
    console.log(`[DELETE_USER_PROFILE] Total records deleted: ${totalDeleted}`)
    console.log(
      `[DELETE_USER_PROFILE] Failed deletions: ${failedDeletions.length}`,
    )

    return {
      success: failedDeletions.length === 0,
      totalDeleted,
      results,
      error:
        failedDeletions.length > 0
          ? `${failedDeletions.length} deletion steps failed`
          : null,
    }
  } catch (error) {
    console.error('[DELETE_USER_PROFILE] Fatal error:', error)
    return {
      success: false,
      totalDeleted: 0,
      results,
      error: (error as Error).message || 'Unknown error',
    }
  }
}
