import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'

import { sendPushNotification } from '../_shared/send-push-notification'
import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/scheduled-notifications'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any

const ACTIVITY_THRESHOLDS = [
  { days: 14, type: 'activity_14d' },
  { days: 7, type: 'activity_7d' },
  { days: 3, type: 'activity_3d' },
]

const CHALLENGE_THRESHOLDS = [
  { days: 7, type: 'challenge_7d' },
  { days: 5, type: 'challenge_5d' },
  { days: 3, type: 'challenge_3d' },
  { days: 1, type: 'challenge_1d' },
]

type Locale = 'GB' | 'LV' | 'NO' | 'DE'

function getLocale(country?: string | null): Locale {
  const value = String(country || '').toUpperCase()

  if (value === 'LV') return 'LV'
  if (value === 'NO') return 'NO'
  if (value === 'DE') return 'DE'
  if (value === 'GB') return 'GB'

  return 'GB'
}

const NOTIFICATION_TEXTS = {
  activity_reminder: {
    GB: {
      title: 'We miss you!',
      body: "Haven't checked in for a while — see what's new today",
    },
    LV: {
      title: 'Mums Tevis pietrūkst!',
      body: 'Sen neesi ienācis — apskati, kas jauns šodien',
    },
    NO: {
      title: 'Vi savner deg!',
      body: 'Du har ikke sjekket inn på en stund — se hva som er nytt i dag',
    },
    DE: {
      title: 'Wir vermissen dich!',
      body: 'Du warst eine Weile nicht aktiv — schau, was es heute Neues gibt',
    },
  },

  challenge_reminder: {
    GB: {
      title: 'Continue your challenge?',
      body: "You've started a challenge — want to continue where you left off?",
    },
    LV: {
      title: 'Turpināt izaicinājumu?',
      body: 'Tu esi sācis izaicinājumu — vēlies turpināt no vietas, kur apstājies?',
    },
    NO: {
      title: 'Fortsette utfordringen?',
      body: 'Du har startet en utfordring — vil du fortsette der du slapp?',
    },
    DE: {
      title: 'Challenge fortsetzen?',
      body: 'Du hast eine Challenge begonnen — möchtest du dort weitermachen, wo du aufgehört hast?',
    },
  },

  new_story: {
    GB: {
      title: 'New story added',
      body: 'Small actions, big circular impact',
    },
    LV: {
      title: 'Pievienots jauns stāsts',
      body: 'Mazas rīcības, liela aprites ietekme',
    },
    NO: {
      title: 'Ny historie lagt til',
      body: 'Små handlinger, stor sirkulær effekt',
    },
    DE: {
      title: 'Neue Geschichte hinzugefügt',
      body: 'Kleine Handlungen, große Kreislaufwirkung',
    },
  },
} as const

function getNotificationText(
  type: keyof typeof NOTIFICATION_TEXTS,
  locale: Locale,
) {
  return NOTIFICATION_TEXTS[type][locale] ?? NOTIFICATION_TEXTS[type].GB
}

async function logNotification(
  userId: string,
  notificationType: string,
  resourceId?: string,
): Promise<void> {
  try {
    await models.NotificationLog.create({
      oduserId: userId,
      notificationType,
      sentAt: new Date().toISOString(),
      resourceId,
    })
  } catch (error) {
    console.warn('[SCHEDULED_NOTIFICATIONS] Failed to log notification:', error)
  }
}

async function hasNotificationBeenSent(
  userId: string,
  notificationType: string,
): Promise<boolean> {
  try {
    const { data } = await models.NotificationLog.get({
      oduserId: userId,
      notificationType,
    })
    return !!data
  } catch {
    return false
  }
}

async function checkActivityReminders(
  userId: string,
  lastActivityAt: string | null | undefined,
  now: Date,
  locale: Locale,
): Promise<void> {
  if (!lastActivityAt) return

  const lastActivity = new Date(lastActivityAt)
  const daysSinceActivity = Math.floor(
    (now.getTime() - lastActivity.getTime()) / (1000 * 60 * 60 * 24),
  )

  // Find the highest applicable threshold
  for (const threshold of ACTIVITY_THRESHOLDS) {
    if (daysSinceActivity >= threshold.days) {
      const alreadySent = await hasNotificationBeenSent(userId, threshold.type)

      if (!alreadySent) {
        const text = getNotificationText('activity_reminder', locale)

        const sent = await sendPushNotification(
          userId,
          text.title,
          text.body,
          { type: 'activity_reminder' },
        )

        if (sent) {
          await logNotification(userId, threshold.type)
          console.log(
            `[SCHEDULED_NOTIFICATIONS] Sent ${threshold.type} to ${userId}`,
          )
        }
      }

      break // Only send highest tier
    }
  }
}

async function checkChallengeInactivity(
  userId: string,
  now: Date,
  locale: Locale,
): Promise<void> {
  // Get active challenges for user
  const { data: challengeData } = await models.UserChallengeData.list({
    filter: {
      userId: { eq: userId },
      active: { eq: true },
      completedAt: { attributeExists: false },
    },
    limit: 10000000,
  })

  if (!challengeData || challengeData.length === 0) return

  for (const challenge of challengeData) {
    if (!challenge.updatedAt) continue

    const lastProgress = new Date(challenge.updatedAt)
    const daysSinceProgress = Math.floor(
      (now.getTime() - lastProgress.getTime()) / (1000 * 60 * 60 * 24),
    )

    for (const threshold of CHALLENGE_THRESHOLDS) {
      if (daysSinceProgress >= threshold.days) {
        const notifType = `${threshold.type}_${challenge.challengeId}`
        const alreadySent = await hasNotificationBeenSent(userId, notifType)

        if (!alreadySent) {
          const text = getNotificationText('challenge_reminder', locale)

          const sent = await sendPushNotification(
            userId,
            text.title,
            text.body,
            { type: 'challenge_reminder', challengeId: challenge.challengeId },
          )

          if (sent) {
            await logNotification(userId, notifType, challenge.challengeId)
            console.log(
              `[SCHEDULED_NOTIFICATIONS] Sent ${notifType} to ${userId}`,
            )
          }
        }

        break // Only send highest tier per challenge
      }
    }
  }
}

async function checkNewStoryNotification(
  userId: string,
  lastActivityAt: string | null | undefined,
  now: Date,
  locale: Locale,
): Promise<void> {
  // Only notify inactive users (> 24 hours)
  if (lastActivityAt) {
    const lastActivity = new Date(lastActivityAt)
    const hoursSinceActivity =
      (now.getTime() - lastActivity.getTime()) / (1000 * 60 * 60)

    if (hoursSinceActivity < 24) return
  }

  // Check if we already sent a story notification today
  const todayKey = `story_${now.toISOString().split('T')[0]}`
  const alreadySent = await hasNotificationBeenSent(userId, todayKey)
  if (alreadySent) return

  // Check for featured stories in last 24 hours
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  const { data: stories } = await models.Story.list({
    filter: {
      isFeatured: { eq: true },
      createdAt: { ge: yesterday.toISOString() },
    },
    limit: 1,
  })

  if (stories && stories.length > 0) {
    const text = getNotificationText('new_story', locale)

    const sent = await sendPushNotification(
      userId,
      text.title,
      text.body,
      { type: 'new_story', storyId: stories[0].id },
    )

    if (sent) {
      await logNotification(userId, todayKey, stories[0].id)
      console.log(
        `[SCHEDULED_NOTIFICATIONS] Sent story notification to ${userId}`,
      )
    }
  }
}

export const handler = async () => {
  console.log('[SCHEDULED_NOTIFICATIONS] Starting scheduled notification check')
  const now = new Date()

  try {
    // Get all users with FCM tokens (only users who can receive notifications)
    const { data: tokens } = await models.FCMToken.list({
      limit: 10000000,
    })

    if (!tokens || tokens.length === 0) {
      console.log('[SCHEDULED_NOTIFICATIONS] No registered tokens found')
      return { success: true, processed: 0 }
    }

    // Get unique user IDs
    const userIds: string[] = Array.from(
      new Set<string>(
        (tokens as any[])
          .map((t) => String(t.userId || ''))
          .filter((id) => id.length > 0),
      ),
    )

    console.log(`[SCHEDULED_NOTIFICATIONS] Processing ${userIds.length} users`)

    let processed = 0

    for (const userId of userIds) {
      try {
        const { data: profile } = await models.UserProfile.get({
          id: userId,
        })

        if (!profile) continue

        const locale = getLocale(profile.country)

        // Check activity reminders
        await checkActivityReminders(
          userId,
          profile.lastActivityAt,
          now,
          locale,
        )

        // Check challenge inactivity
        await checkChallengeInactivity(userId, now, locale)

        // Check new story notifications
        await checkNewStoryNotification(
          userId,
          profile.lastActivityAt,
          now,
          locale,
        )

        processed++
      } catch (error) {
        console.warn(
          `[SCHEDULED_NOTIFICATIONS] Error processing user ${userId}:`,
          error,
        )
      }
    }

    console.log(
      `[SCHEDULED_NOTIFICATIONS] Completed. Processed ${processed} users`,
    )

    return { success: true, processed }
  } catch (error) {
    console.error('[SCHEDULED_NOTIFICATIONS] Fatal error:', error)
    return { success: false, error: (error as Error).message }
  }
}