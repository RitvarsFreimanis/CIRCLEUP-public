import { getItem } from '../../shared/impact-store'
import { syncHabitChallengeSlots } from '../../shared/habit-slots'
import {
  slotCheckInIds,
  requiredHabitOccurrences,
} from '../../shared/habit-slot-policy'
import { completeChallenge } from '../progress-challenge/progression-helpers'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'
import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'

import type { Schema } from '../../data/resource'
import { habitChallengeIds } from './challenge-links'
import { recordCheckIn } from './record-check-in'

// @ts-ignore
import { env } from '$amplify/env/check-in-habit'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)
const client = generateClient<Schema>()
const models = client.models as any
const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}))

function checked(result: any) {
  if (result.errors?.length) throw new Error(result.errors[0].message)
  return result.data
}

async function finishWaitingChallenges(
  userId: string,
  habitId: string,
  total: number,
) {
  let nextToken: string | undefined
  do {
    const result = await models.ChallengeHabit.list({
      filter: { habitId: { eq: habitId } },
      limit: 250,
      nextToken,
    })
    const links = checked(result) || []
    nextToken = result.nextToken || undefined
    for (const link of links) {
      const record = await getItem(
        env.CHALLENGE_PROGRESS_TABLE,
        { userId, challengeId: link.challengeId },
        dynamo,
      )
      if (
        !record?.waitingForHabitCompletion ||
        record.selectedHabitId !== habitId
      )
        continue
      if (
        slotCheckInIds(record).length <
        requiredHabitOccurrences(link.requiredCompletions)
      )
        continue
      const challenge = checked(
        await models.Challenge.get({ id: link.challengeId }),
      )
      await completeChallenge({
        client,
        userId,
        challengeId: link.challengeId,
        userChallengeData: record,
        country: challenge.country,
        updates: {},
        validationMetadata: {},
        challengeData: challenge,
      })
    }
  } while (nextToken)
}

export const handler = async (event: any) => {
  const { habitId, requestId } = event.arguments
  const userId = event.identity.sub

  try {
    const habit = checked(await models.Habit.get({ id: habitId }))
    if (!habit) throw new Error('Habit not found')
    const progressTable = process.env.HABIT_PROGRESS_TABLE
    const historyTable = process.env.HABIT_CHECK_IN_TABLE
    if (!progressTable || !historyTable)
      throw new Error('Habit history is not configured')

    const challengeProgressTable = process.env.CHALLENGE_PROGRESS_TABLE
    if (!challengeProgressTable)
      throw new Error('Challenge habit links are not configured')
    const challengeIds = await habitChallengeIds(
      dynamo,
      challengeProgressTable,
      userId,
      habitId,
    )
    const result = await recordCheckIn(dynamo, {
      userId,
      habitId,
      requestId,
      defaultInterval: habit.secondsBetweenCheckIn,
      progressTable,
      historyTable,
      challengeIds,
    })
    if (!result.event) {
      return {
        success: false,
        error: 'Please wait before checking in again',
        canCheckIn: false,
        nextCheckInAt: result.nextCheckInAt,
      }
    }

    const entry = result.event
    let newBadges: string[] = []
    const tables = {
      events: env.HABIT_CHECK_IN_TABLE,
      links: env.HABIT_SAVINGS_LINK_TABLE,
      progress: env.CHALLENGE_PROGRESS_TABLE,
      tasks: env.TASK_PROGRESS_TABLE,
      personalTasks: env.PERSONAL_TASK_PROGRESS_TABLE,
    }
    try {
      await syncHabitChallengeSlots(models, userId, habitId, tables, dynamo)
    } catch (error) {
      console.warn(
        'Check-in saved; challenge slot sync will retry on refresh',
        error,
      )
    }
    try {
      await finishWaitingChallenges(userId, habitId, entry.totalCompletions)
      if (!result.replayed) {
        const badgeResult = await client.mutations.awardBadges({
          userId,
          context: 'habit_checkin',
        })
        // Normalize AWSJSON before returning badge codes as a string array.
        let parsedBadges: unknown = badgeResult.data?.newBadges
        if (typeof parsedBadges === 'string') {
          try {
            parsedBadges = JSON.parse(parsedBadges)
          } catch {
            parsedBadges = []
          }
        }
        newBadges = Array.isArray(parsedBadges)
          ? parsedBadges.filter(
              (badge): badge is string => typeof badge === 'string',
            )
          : []
      }
    } catch (error) {
      // The committed check-in remains successful if a follow-up fails.
      console.error('Habit check-in follow-up failed:', error)
    }
    return {
      success: true,
      error: null,
      checkInId: entry.id,
      progress: {
        totalCompletions: entry.totalCompletions,
        currentStreak: entry.currentStreak,
        lastCheckInAt: entry.occurredAt,
      },
      canCheckIn: false,
      nextCheckInAt: new Date(
        Date.parse(entry.occurredAt) + entry.intervalSeconds * 1000,
      ).toISOString(),
      newBadges,
    }
  } catch (error: any) {
    console.error('Error in checkInHabit:', error)
    return {
      success: false,
      error: error.message || 'Failed to check in habit',
      progress: null,
      canCheckIn: false,
      nextCheckInAt: null,
    }
  }
}
