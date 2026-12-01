import { expect, it, vi } from 'vitest'
import { habitSelectionUpdates } from './habit-selection-updates'
import { parseSlots } from '../../shared/habit-slot-policy'
import { progressToNextNode } from './progression-helpers'

it('sends a serialized AWSJSON reset through the real habit-selection progression path', async () => {
  const update = vi.fn(async (input: any) => {
    // Match the GraphQL AWSJSON input boundary that rejects a raw array.
    expect(typeof input.habitSlots).toBe('string')
    expect(JSON.parse(input.habitSlots)).toEqual([])
    expect(parseSlots(input.habitSlots)).toEqual([])
    expect(input.habitExcludedCheckInIds).toEqual([])
    return { data: input }
  })
  const result = await progressToNextNode(
    {
      userId: 'user',
      challengeId: 'challenge',
      country: 'gb',
      userChallengeData: { stage: 1, currentNodeId: 'choose' },
      updates: habitSelectionUpdates(null, 'habit', '2026-11-26T10:00:00Z'),
      validationMetadata: {},
      client: {
        models: {
          ChallengeNode: { get: async () => ({ data: { id: 'next' } }) },
          UserChallengeData: { update },
          PublicUserChallengeProgress: {
            get: async () => ({ data: null }),
            create: async () => ({ data: {} }),
          },
        },
      },
    },
    { targetNodeId: 'next', setStage: 1 },
  )
  expect(result.success).toBe(true)
  expect(update).toHaveBeenCalledWith(
    expect.objectContaining({
      selectedHabitId: 'habit',
      habitSelectedAt: '2026-11-26T10:00:00Z',
      habitSlotsVersion: 0,
      currentNodeId: 'next',
    }),
  )
})

it('preserves existing slots and their version when the same habit is selected again', () => {
  expect(habitSelectionUpdates('habit', 'habit')).toEqual({
    selectedHabitId: 'habit',
  })
})

it('resets slots when switching to a different habit', () => {
  expect(habitSelectionUpdates('old-habit', 'new-habit')).toMatchObject({
    selectedHabitId: 'new-habit',
    habitSlots: '[]',
    habitSlotsVersion: 0,
    habitExcludedCheckInIds: [],
  })
})
