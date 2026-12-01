import { buildHabitExport } from '../../shared/habit-export'

const listAll = async <T>(
  listFn: (
    args: any,
  ) => Promise<{ data?: T[]; nextToken?: string | null; errors?: any }>,
  args: Record<string, any>,
): Promise<T[]> => {
  const all: T[] = []
  let nextToken: string | null | undefined = null

  do {
    const result = await listFn({
      ...args,
      nextToken: nextToken || undefined,
    })

    if (result.errors?.length) {
      throw new Error(
        Array.isArray(result.errors)
          ? result.errors.map((e: any) => e.message).join(', ')
          : 'Failed to load paginated data',
      )
    }

    if (result.data?.length) {
      all.push(...result.data)
    }

    nextToken = result.nextToken
  } while (nextToken)

  return all
}

export async function collectUserData(models: any, projectId: string) {
  try {
    let userProfiles: any[] = []

    try {
      userProfiles = await listAll(models.UserProfile.list as any, {
        filter: { projectId: { eq: projectId } },
      })
    } catch (error) {
      return {
        success: false,
        error: `Error fetching user profile: ${(error as Error).message}`,
      }
    }

    if (!userProfiles || userProfiles.length === 0) {
      return {
        success: false,
        error: 'User profile not found',
      }
    }

    const userProfile = userProfiles[0]
    const userId = userProfile.id

    const fetchRelatedData = async () => {
      const [
        challengeData,
        taskProgress,
        personalTasks,
        personalTaskProgress,
        habitProgress,
        notes,
        stories,
        sentInvites,
        receivedInvites,
        badges,
        habitCheckIns,
        habitSavingsLinks,
      ] = await Promise.all([
        listAll(models.UserChallengeData.list as any, {
          filter: { userId: { eq: userId } },
        }),
        listAll(models.UserTaskProgress.list as any, {
          filter: { userId: { eq: userId } },
        }),
        listAll(models.PersonalTask.list as any, {
          filter: { ownerId: { eq: userId } },
        }),
        listAll(models.PersonalTaskProgress.list as any, {
          filter: { userId: { eq: userId } },
        }),
        listAll(models.UserHabitProgress.list as any, {
          filter: { userId: { eq: userId } },
        }),
        listAll(models.Note.list as any, {
          filter: { ownerId: { eq: userId } },
        }),
        listAll(models.Story.list as any, {
          filter: { owner: { eq: userId } },
        }),
        listAll(models.Invite.list as any, {
          filter: { inviterId: { eq: userId } },
        }),
        listAll(models.Invite.list as any, {
          filter: { inviteeId: { eq: userId } },
        }),
        listAll(models.UserBadges.list as any, {
          filter: { userId: { eq: userId } },
        }),
        listAll(models.HabitCheckIn.list as any, {
          filter: { userId: { eq: userId } },
        }),
        listAll(models.HabitSavingsLink.list as any, {
          filter: { userId: { eq: userId } },
        }),
      ])

      return {
        challengeData,
        taskProgress,
        personalTasks,
        personalTaskProgress,
        habitProgress,
        notes,
        stories,
        sentInvites,
        receivedInvites,
        badges,
        habitCheckIns,
        habitSavingsLinks,
      }
    }

    const relatedData = await fetchRelatedData()

    const habitIdsToFetch = [
      ...new Set([
        ...relatedData.challengeData
          .map((c: any) => c.selectedHabitId)
          .filter(Boolean),
        ...relatedData.habitProgress.map((h: any) => h.habitId).filter(Boolean),
        ...relatedData.habitCheckIns.map((h: any) => h.habitId).filter(Boolean),
      ]),
    ]

    const habitMap: Record<string, string> = {}
    if (habitIdsToFetch.length > 0) {
      await Promise.all(
        habitIdsToFetch.map(async (habitId) => {
          const { data: habit, errors } = await (models.Habit as any).get({
            id: habitId,
          })
          if (errors?.length)
            throw new Error(errors.map((e: any) => e.message).join(', '))
          if (habit) habitMap[habitId as string] = habit.title
        }),
      )
    }

    const challengeIds = [
      ...new Set(
        relatedData.challengeData
          .map((c: any) => c.challengeId)
          .filter(Boolean),
      ),
    ]
    const challengeInfoMap: Record<
      string,
      { title: string | null; adminTitle: string | null }
    > = {}

    if (challengeIds.length > 0) {
      await Promise.all(
        challengeIds.map(async (challengeId) => {
          const { data: challenge, errors } = await models.Challenge.get({
            id: challengeId,
          })
          if (errors?.length)
            throw new Error(errors.map((e: any) => e.message).join(', '))

          if (challenge) {
            challengeInfoMap[challengeId as string] = {
              title: challenge.title ?? null,
              adminTitle: challenge.adminTitle ?? null,
            }
          }
        }),
      )
    }

    const challengeData = relatedData.challengeData.map((c: any) => ({
      ...c,
      stage: c.stage,
      challengeTitle: c.challengeId
        ? (challengeInfoMap[c.challengeId]?.title ?? null)
        : null,
      challengeAdminTitle: c.challengeId
        ? (challengeInfoMap[c.challengeId]?.adminTitle ?? null)
        : null,
      selectedHabitTitle: c.selectedHabitId
        ? (habitMap[c.selectedHabitId] ?? null)
        : null,
    }))

    const requirements = new Map<string, number>()
    await Promise.all(
      challengeData
        .filter((c: any) => c.selectedHabitId)
        .map(async (c: any) => {
          const result = await models.ChallengeHabit.get({
            challengeId: c.challengeId,
            habitId: c.selectedHabitId,
          })
          if (result.errors?.length)
            throw new Error(result.errors.map((e: any) => e.message).join(', '))
          if (result.data)
            requirements.set(c.challengeId, result.data.requiredCompletions)
        }),
    )
    const behaviourExport = buildHabitExport(
      userId,
      challengeData,
      relatedData.habitCheckIns,
      relatedData.habitSavingsLinks,
      habitMap,
      requirements,
    )

    const habitProgress = relatedData.habitProgress.map((h: any) => ({
      ...h,
      habitTitle: h.habitId ? (habitMap[h.habitId] ?? null) : null,
    }))

    let household = null
    if (userProfile?.householdId) {
      const { data: householdData } =
        // @ignore Complex union type
        await models.Household.get({
          id: userProfile.householdId,
        })
      household = householdData
    }

    let group = null
    if (userProfile?.groupId) {
      const { data: groupData } =
        // @ts-ignore Complex union type
        await models.Group.get({
          id: userProfile.groupId,
        })
      group = groupData
    }

    return {
      success: true,
      data: {
        userProfile,
        household,
        group,
        ...relatedData,
        ...behaviourExport,
        habitProgress,
        exportSchemaVersion: 2,
        exportedAt: new Date().toISOString(),
      },
    }
  } catch (error) {
    console.error('Get user data error:', error)
    return {
      success: false,
      error: (error as Error).message || 'Unknown error',
    }
  }
}
