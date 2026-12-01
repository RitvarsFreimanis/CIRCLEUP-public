import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'
import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'

import { sendPushNotification } from '../_shared/send-push-notification'
import {
  checkAwarenessI,
  checkAwarenessII,
  checkCommunity,
  checkDailyStrike,
  checkIdentity,
  checkSkillBuilding,
  checkStorytelling,
} from './badge-checkers'
import { deduplicateBadges } from './badge-utils'
import type { Schema } from '../../data/resource'

// @ts-ignore
import { env } from '$amplify/env/award-badges'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)
const client = generateClient<Schema>()
const models = client.models as any

const BADGE_NOTIFICATIONS = {
  en: {
    title: 'You earned a new badge!',
    body: 'Check your profile to see it.',
  },
  de: {
    title: 'Du hast ein neues Abzeichen verdient!',
    body: 'Überprüfe dein Profil, um es zu sehen.',
  },
  lv: {
    title: 'Jūs nopelnījāt jaunu nozīmi!',
    body: 'Pārbaudiet savu profilu, lai to redzētu.',
  },
  no: {
    title: 'Du har opptjent et nytt merke!',
    body: 'Sjekk profilen din for å se det.',
  },
}

const getLanguageFromCountry = (
  country?: string | null,
): 'en' | 'de' | 'lv' | 'no' => {
  if (!country) return 'en'
  const countryUpper = country.toUpperCase()

  switch (countryUpper) {
    case 'DE':
    case 'AT':
    case 'CH':
      return 'de'
    case 'LV':
      return 'lv'
    case 'NO':
      return 'no'
    default:
      return 'en'
  }
}

type Context =
  | 'challenge_complete'
  | 'habit_checkin'
  | 'story_created'
  | 'bookmark_given'
  | 'bookmark_received'
  | 'group_joined'

export const handler = async (event: any) => {
  const { userId, context } = event.arguments as {
    userId: string
    context: Context
  }

  try {
    if (!context) {
      throw new Error('Context required')
    }


    const { data: existingBadges } = await models.UserBadges.list({
      filter: { userId: { eq: userId } },
      limit: 10000000,
    })

    const allNewBadgeCodes: Array<string> = []

    if (context === 'habit_checkin') {
      const dailyStrikeBadges = await checkDailyStrike(userId, client as any)
      allNewBadgeCodes.push(...dailyStrikeBadges)
    }

    if (context === 'challenge_complete') {
      const [
        awarenessIBadges,
        awarenessIIBadges,
        skillBuildingBadges,
        communityBadges,
      ] = await Promise.all([
        checkAwarenessI(userId, client as any),
        checkAwarenessII(userId, client as any),
        checkSkillBuilding(userId, client as any),
        checkCommunity(userId, client as any),
      ])

      allNewBadgeCodes.push(
        ...awarenessIBadges,
        ...awarenessIIBadges,
        ...skillBuildingBadges,
        ...communityBadges,
      )
    }

    if (context === 'group_joined') {
      const communityBadges = await checkCommunity(userId, client as any)
      allNewBadgeCodes.push(...communityBadges)
    }

    if (context === 'story_created' || context === 'bookmark_received') {
      const storytellingBadges = await checkStorytelling(userId, client as any)
      allNewBadgeCodes.push(...storytellingBadges)
    }

    if (context === 'bookmark_given') {
      const { data: userProfile } = await models.UserProfile.get({
        id: userId,
      })
      const savedPostsCount = userProfile?.savedPosts?.length || 0
      if (savedPostsCount >= 10) {
        allNewBadgeCodes.push('ST_T3')
      }
    }

    const uniqueBadgeCodes = [...new Set(allNewBadgeCodes)]
    const newBadgeCodes = deduplicateBadges(
      uniqueBadgeCodes,
      existingBadges || [],
    )

    if (newBadgeCodes.length > 0) {
      await Promise.all(
        newBadgeCodes.map((badgeCode) =>
          models.UserBadges.create({
            userId,
            badgeCode,
            dateEarned: new Date().toISOString(),
          }),
        ),
      )
    }

    const updatedBadges = [
      ...(existingBadges || []),
      ...newBadgeCodes.map((badgeCode) => ({ badgeCode })),
    ] as any

    const identityBadges = await checkIdentity(updatedBadges)
    const newIdentityBadges = deduplicateBadges(identityBadges, updatedBadges)

    if (newIdentityBadges.length > 0) {
      await Promise.all(
        newIdentityBadges.map((badgeCode) =>
          models.UserBadges.create({
            userId,
            badgeCode,
            dateEarned: new Date().toISOString(),
          }),
        ),
      )
      newBadgeCodes.push(...newIdentityBadges)
    }

    if (newBadgeCodes.length > 0) {
      const { data: userProfile } = await models.UserProfile.get({
        id: userId,
      })
      const language = getLanguageFromCountry(userProfile?.country)
      const notification = BADGE_NOTIFICATIONS[language]

      await sendPushNotification(
        userId,
        notification.title,
        notification.body,
        { type: 'badge_earned' },
      )
    }

    return {
      success: true,
      error: null,
      newBadges: newBadgeCodes,
    }
  } catch (error) {
    console.error('Error awarding badges:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      newBadges: [],
    }
  }
}
