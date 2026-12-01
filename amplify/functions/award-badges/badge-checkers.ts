import { BADGE_DEFINITIONS } from './badge-definitions'
import { getQualifiedTiers } from './badge-utils'
import type { Schema } from '../../data/resource'

type AmplifyClient = {
  models: {
    UserHabitProgress: any
    UserProfile: any
    UserTaskProgress: any
    UserChallengeData: any
    Challenge: any
    GroupMember: any
    Story: any
    ContentTask: any
    PersonalTask: any
    PersonalTaskProgress: any
  }
}

export async function checkDailyStrike(
  userId: string,
  client: AmplifyClient,
): Promise<Array<string>> {
  const { data: habitProgress } = await client.models.UserHabitProgress.list({
    filter: { userId: { eq: userId } },
    limit: 10000000,
  })

  if (!habitProgress || habitProgress.length === 0) {
    return []
  }

  const maxStreak = Math.max(
    ...habitProgress.map((hp: any) => hp.currentStreak || 0),
  )

  const family = BADGE_DEFINITIONS.find((f) => f.familyCode === 'DAILY_STRIKE')
  if (!family) return []

  return getQualifiedTiers(family.tiers, maxStreak)
}

export async function checkAwarenessI(
  userId: string,
  client: AmplifyClient,
): Promise<Array<string>> {
  const { data: userProfile } = await client.models.UserProfile.get({
    id: userId,
  })

  if (!userProfile) {
    return []
  }

  const totalCo2 = userProfile.totalCo2Avoided || 0

  const family = BADGE_DEFINITIONS.find((f) => f.familyCode === 'AWARENESS_I')
  if (!family) return []

  return getQualifiedTiers(family.tiers, totalCo2)
}

export async function checkAwarenessII(
  userId: string,
  client: AmplifyClient,
): Promise<Array<string>> {
  const { data: personalTasks } = await client.models.PersonalTask.list({
    filter: {
      ownerId: { eq: userId },
      taskCode: { eq: 'E000' },
    },
    limit: 10000000,
  })

  if (!personalTasks || personalTasks.length === 0) {
    return []
  }

  let completionCount = 0
  for (const task of personalTasks) {
    const { data: progress } = await client.models.PersonalTaskProgress.get({
      userId,
      personalTaskId: task.id,
    })
    if (progress?.completed) {
      completionCount++
    }
  }

  const family = BADGE_DEFINITIONS.find((f) => f.familyCode === 'AWARENESS_II')
  if (!family) return []

  return getQualifiedTiers(family.tiers, completionCount)
}

export async function checkSkillBuilding(
  userId: string,
  client: AmplifyClient,
): Promise<Array<string>> {
  const badges: Array<string> = []

  const { data: challengeData } = await client.models.UserChallengeData.list({
    filter: {
      userId: { eq: userId },
      active: { eq: false },
    },
    limit: 10000000,
  })

  if (!challengeData || challengeData.length === 0) {
    return []
  }

  const completedChallenges = challengeData.filter(
    (cd: any) => cd.active === false,
  )

  if (completedChallenges.length >= 1) {
    badges.push('SB_T1')
  }

  const challengeIds = completedChallenges.map((cd: any) => cd.challengeId)
  const { data: challenges } = await client.models.Challenge.list({
    filter: {
      or: challengeIds.map((id: string) => ({ id: { eq: id } })),
    },
    limit: 10000000,
  })

  if (challenges && challenges.length > 0) {
    const categories = new Set(
      challenges
        .filter((c: any) => c.isCommunityChallenge === false)
        .map((c: any) => c.category),
    )
    const domains = ['Food', 'Electronics', 'Textile', 'Packaging']
    const hasAllDomains = domains.every((d) => categories.has(d))

    if (hasAllDomains) {
      badges.push('SB_T2')
    }
  }

  const { data: habitProgress } = await client.models.UserHabitProgress.list({
    filter: { userId: { eq: userId } },
    limit: 10000000,
  })

  if (habitProgress && habitProgress.length > 0) {
    const maxCompletions = Math.max(
      ...habitProgress.map((hp: any) => hp.totalCompletions || 0),
    )
    if (maxCompletions >= 10) {
      badges.push('SB_T3')
    }
  }

  return badges
}

export async function checkCommunity(
  userId: string,
  client: AmplifyClient,
): Promise<Array<string>> {
  const badges: Array<string> = []

  const { data: challengeData } = await client.models.UserChallengeData.list({
    filter: {
      userId: { eq: userId },
      active: { eq: false },
    },
    limit: 10000000,
  })

  if (challengeData && challengeData.length > 0) {
    const challengeIds = challengeData.map((cd: any) => cd.challengeId)
    const { data: challenges } = await client.models.Challenge.list({
      filter: {
        or: challengeIds.map((id: string) => ({ id: { eq: id } })),
      },
      limit: 10000000,
    })

    const hasCommunityChallenge = challenges?.some(
      (c: any) => c.isCommunityChallenge === true,
    )
    if (hasCommunityChallenge) {
      badges.push('COM_T1')
    }
  }

  const { data: groupMemberships } = await client.models.GroupMember.list({
    filter: { userId: { eq: userId } },
    limit: 10000000,
  })

  if (groupMemberships && groupMemberships.length > 0) {
    badges.push('COM_T2')
  }

  return badges
}

export async function checkStorytelling(
  userId: string,
  client: AmplifyClient,
): Promise<Array<string>> {
  const badges: Array<string> = []

  const { data: stories } = await client.models.Story.list({
    filter: { owner: { eq: userId } },
    limit: 10000000,
  })

  const storyCount = stories?.length || 0
  if (storyCount >= 1) {
    badges.push('ST_T1')
  }
  if (storyCount >= 10) {
    badges.push('ST_T2')
  }

  const { data: userProfile } = await client.models.UserProfile.get({
    id: userId,
  })
  const savedPostsCount = userProfile?.savedPosts?.length || 0
  if (savedPostsCount >= 10) {
    badges.push('ST_T3')
  }

  if (stories && stories.length > 0) {
    const totalBookmarks = stories.reduce(
      (sum: number, story: any) => sum + (story.bookmarkCount || 0),
      0,
    )
    if (totalBookmarks >= 10) {
      badges.push('ST_T4')
    }
  }

  return badges
}

export async function checkIdentity(
  existingBadges: Array<Schema['UserBadges']['type']>,
): Promise<Array<string>> {
  const familyCounts = {
    AWARENESS: false,
    SKILL_BUILDING: false,
    COMMUNITY: false,
    STORYTELLING: false,
  }

  for (const badge of existingBadges) {
    const prefix = badge.badgeCode.split('_')[0]
    if (prefix === 'AW1' || prefix === 'AW2') {
      familyCounts.AWARENESS = true
    } else if (prefix === 'SB') {
      familyCounts.SKILL_BUILDING = true
    } else if (prefix === 'COM') {
      familyCounts.COMMUNITY = true
    } else if (prefix === 'ST') {
      familyCounts.STORYTELLING = true
    }
  }

  const qualifiedFamilies = Object.values(familyCounts).filter(Boolean).length
  if (qualifiedFamilies >= 4) {
    return ['ID_T1']
  }

  return []
}
