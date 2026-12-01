import { describe, expect, it, vi } from 'vitest'
import { collectUserData } from './collect-user-data'

function setup() {
  const normalLca = JSON.stringify([
    {
      id: 'normal',
      sourceRequestId: 'task:normal',
      waste_type: 'Tomato',
      amount: 2,
      co2: 1.6,
    },
  ])
  const event = {
    id: 'one',
    userId: 'user',
    habitId: 'habit',
    occurredAt: '2026-11-25T10:00:00Z',
    savingsStatus: 'REPORTED',
    savingsDomain: 'Food',
    savingsEntries: JSON.stringify([
      { id: 'food', waste_type: 'Bread', amount: 2, co2: 1.2 },
      {
        id: 'packaging',
        domain: 'Packaging',
        waste_type: 'Plastic',
        amount: 1,
        co2: 3,
      },
    ]),
  }
  const challenges = ['a', 'b'].map((challengeId) => ({
    userId: 'user',
    challengeId,
    selectedHabitId: 'habit',
    active: true,
    lcaResponses: normalLca,
    habitSlots: JSON.stringify([
      { index: 0, checkInId: 'one', manual: false },
      { index: 1, checkInId: null, manual: false },
    ]),
  }))
  const models: any = Object.fromEntries(
    [
      'UserProfile',
      'UserChallengeData',
      'UserTaskProgress',
      'PersonalTask',
      'PersonalTaskProgress',
      'UserHabitProgress',
      'Note',
      'Story',
      'Invite',
      'UserBadges',
      'HabitCheckIn',
      'HabitSavingsLink',
    ].map((name) => [name, { list: vi.fn(async () => ({ data: [] })) }]),
  )
  models.UserProfile.list.mockResolvedValue({
    data: [{ id: 'user', projectId: 'P1', country: 'lv' }],
  })
  models.UserChallengeData.list.mockResolvedValue({ data: challenges })
  models.HabitCheckIn.list.mockImplementation(async ({ nextToken }: any) =>
    nextToken
      ? {
          data: [
            {
              ...event,
              id: 'two',
              occurredAt: '2026-11-26T10:00:00Z',
              savingsStatus: 'UNREPORTED',
              savingsEntries: null,
            },
            { ...event, id: 'none', savingsStatus: 'NONE', savingsEntries: [] },
          ],
        }
      : { data: [event], nextToken: 'page-two' },
  )
  models.Habit = {
    get: vi.fn(async () => ({
      data: { title: 'Share leftovers', timesToCheckIn: 30 },
    })),
  }
  models.Challenge = {
    get: vi.fn(async ({ id }: any) => ({
      data: { title: `Challenge ${id}`, adminTitle: `Admin ${id}` },
    })),
  }
  models.ChallengeHabit = {
    get: vi.fn(async () => ({ data: { requiredCompletions: 2 } })),
  }
  return { models, normalLca }
}

describe('admin user data collection', () => {
  it('exports every paginated check-in, mixed-domain LCA products and challenge references without copying products into ordinary task responses', async () => {
    const { models, normalLca } = setup()
    const result: any = await collectUserData(models, 'P1')
    expect(result.success).toBe(true)
    const data = result.data
    expect(data.exportSchemaVersion).toBe(2)
    expect(data.habitCheckIns).toHaveLength(3)
    expect(models.HabitCheckIn.list).toHaveBeenLastCalledWith(
      expect.objectContaining({
        nextToken: 'page-two',
        filter: { userId: { eq: 'user' } },
      }),
    )
    expect(data.habitCheckIns.find((e: any) => e.id === 'one')).toMatchObject({
      includedChallengeIds: ['a', 'b'],
      savingsCo2Kg: 4.2,
      habitTitle: 'Share leftovers',
    })
    expect(data.habitCheckIns.find((e: any) => e.id === 'two')).toMatchObject({
      savingsStatus: 'UNREPORTED',
      savingsCo2Kg: null,
      includedChallengeIds: [],
    })
    expect(data.habitCheckIns.find((e: any) => e.id === 'none')).toMatchObject({
      savingsStatus: 'NONE',
      savingsCo2Kg: 0,
    })
    expect(data.habitLcaEntries).toHaveLength(2)
    expect(data.habitLcaEntries.map((e: any) => e.domain)).toEqual([
      'Food',
      'Packaging',
    ])
    expect(
      new Set(data.habitLcaEntries.map((e: any) => e.sourceKey)).size,
    ).toBe(2)
    expect(data.challengeHabitOccurrences).toHaveLength(4)
    for (const challenge of data.challengeData) {
      expect(challenge.lcaResponses).toBe(normalLca)
      expect(challenge).toMatchObject({
        habitRequiredCompletions: 2,
        habitCompletedOccurrences: 1,
        habitCheckInIds: ['one'],
      })
    }
    expect(models.Habit.get).toHaveBeenCalledWith({ id: 'habit' })
  })
  it('fails visibly on an error on a later check-in page instead of returning an incomplete successful export', async () => {
    const { models } = setup()
    models.HabitCheckIn.list.mockImplementation(async ({ nextToken }: any) =>
      nextToken
        ? { data: [], errors: [{ message: 'Check-in page failed' }] }
        : { data: [], nextToken: 'next' },
    )
    const result = await collectUserData(models, 'P1')
    expect(result).toMatchObject({
      success: false,
      error: 'Check-in page failed',
    })
    expect(result).not.toHaveProperty('data')
  })
  it('supports a participant with no check-ins and retains a selected habit as empty slots', async () => {
    const { models } = setup()
    models.HabitCheckIn.list.mockResolvedValue({ data: [] })
    models.UserChallengeData.list.mockResolvedValue({
      data: [{ userId: 'user', challengeId: 'a', selectedHabitId: 'habit' }],
    })
    const result: any = await collectUserData(models, 'P1')
    expect(result.success).toBe(true)
    expect(result.data.habitCheckIns).toEqual([])
    expect(result.data.challengeHabitOccurrences).toHaveLength(2)
    expect(
      result.data.challengeHabitOccurrences.every(
        (row: any) => row.savingsStatus === 'NOT_COMPLETED',
      ),
    ).toBe(true)
  })
})
