import { describe, expect, it, vi } from 'vitest'
import { completeChallenge, progressToNextNode } from './progression-helpers'

function setup(completed = false) {
  const task = {
    userId: 'user',
    challengeId: 'challenge',
    taskCode: 'habit-guide',
    completed,
  }
  const listTasks = vi.fn(async () => ({ data: [task] }))
  const update = vi.fn(async (input: any) => ({ data: input }))
  const ctx = {
    userId: 'user',
    challengeId: 'challenge',
    country: 'gb',
    userChallengeData: {
      stage: 1,
      currentNodeId: 'guide',
      selectedHabitId: 'habit',
      deferredLcaRequests: [],
    },
    updates: {},
    validationMetadata: {},
    challengeData: {},
    client: {
      models: {
        ChallengeNode: { get: vi.fn(async () => ({ data: { id: 'next' } })) },
        UserTaskProgress: { list: listTasks },
        UserChallengeData: { update },
        PublicUserChallengeProgress: {
          get: vi.fn(async () => ({ data: null })),
          create: vi.fn(async () => ({ data: {} })),
        },
        ChallengeHabit: {
          get: vi.fn(async () => ({ data: { requiredCompletions: 1 } })),
        },
        UserHabitProgress: {
          get: vi.fn(async () => ({ data: { totalCompletions: 1 } })),
        },
      },
      mutations: {
        awardBadges: vi.fn(async () => ({ data: { newBadges: [] } })),
      },
    },
  }
  return { ctx, task, update, listTasks }
}

describe('deferring a habit while reading a challenge', () => {
  it('allows the next node in the same stage without completing the habit or queuing an LCA prompt', async () => {
    const { ctx, task, update, listTasks } = setup()
    const result = await progressToNextNode(ctx, {
      targetNodeId: 'next',
      setStage: 1,
    })
    expect(result.success).toBe(true)
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ currentNodeId: 'next', stage: 1 }),
    )
    expect(task.completed).toBe(false)
    expect(result.validationResult).not.toHaveProperty('showLcaPopup')
    expect(listTasks).not.toHaveBeenCalled()
  })
  it('still prevents a stage increase when the habit has not been marked complete', async () => {
    const { ctx, task, update } = setup()
    const result = await progressToNextNode(ctx, {
      targetNodeId: 'next',
      setStage: 2,
    })
    expect(result).toMatchObject({ success: false, error: 'tasks_incomplete' })
    expect(update).not.toHaveBeenCalled()
    expect(task.completed).toBe(false)
  })
  it('allows the stage increase once the occurrence selection has completed the habit', async () => {
    const { ctx, update } = setup(true)
    const result = await progressToNextNode(ctx, {
      targetNodeId: 'next',
      setStage: 2,
    })
    expect(result.success).toBe(true)
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ stage: 2 }))
  })
  it('does not finish the challenge with an unconfirmed habit, even when lifetime repetition requirements are satisfied', async () => {
    const { ctx, update } = setup()
    const result = await completeChallenge(ctx)
    expect(result).toMatchObject({
      success: false,
      error: 'tasks_incomplete',
      completed: false,
    })
    expect(update).not.toHaveBeenCalled()
  })
  it('retains the existing required habit repetition check', async () => {
    const { ctx, update } = setup(true)
    ctx.client.models.UserHabitProgress.get.mockResolvedValue({
      data: { totalCompletions: 0 },
    })
    const result = await completeChallenge(ctx)
    expect(result).toMatchObject({
      completed: false,
      validationResult: { habitIncomplete: true },
    })
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        active: true,
        waitingForHabitCompletion: true,
      }),
    )
  })
})

it('uses included occurrence slots rather than lifetime habit totals for challenge completion', async () => {
  const { ctx, update } = setup(true)
  ;(ctx.userChallengeData as any).habitSlots = [
    { index: 0, checkInId: 'one', manual: false },
    { index: 1, checkInId: null, manual: false },
    { index: 2, checkInId: null, manual: false },
  ]
  ctx.client.models.ChallengeHabit.get.mockResolvedValue({
    data: { requiredCompletions: 3 },
  })
  ctx.client.models.UserHabitProgress.get.mockResolvedValue({
    data: { totalCompletions: 100 },
  })
  const result = await completeChallenge(ctx)
  expect(result).toMatchObject({
    completed: false,
    validationResult: {
      habitIncomplete: true,
      habitCompletions: 1,
      habitRequired: 3,
    },
  })
  expect(update).toHaveBeenCalledWith(
    expect.objectContaining({ active: true, waitingForHabitCompletion: true }),
  )
})

it('uses canonical slots when the task completion projection has not caught up yet', async () => {
  const { ctx, update } = setup(false)
  ;(ctx.userChallengeData as any).habitSlots = [
    { index: 0, checkInId: 'one', manual: false },
  ]
  ;(ctx.client.models as any).ContentTask = {
    get: async () => ({ data: { tutorial: true } }),
  }
  const result = await progressToNextNode(ctx, {
    targetNodeId: 'next',
    setStage: 2,
  })
  expect(result.success).toBe(true)
  expect(update).toHaveBeenCalledWith(expect.objectContaining({ stage: 2 }))
})
it('does not accept an old completed flag when a habit still has unfilled slots', async () => {
  const { ctx, update } = setup(true)
  ;(ctx.userChallengeData as any).habitSlots = [
    { index: 0, checkInId: null, manual: false },
  ]
  ;(ctx.client.models as any).ContentTask = {
    get: async () => ({ data: { tutorial: true } }),
  }
  const result = await progressToNextNode(ctx, {
    targetNodeId: 'next',
    setStage: 2,
  })
  expect(result).toMatchObject({ success: false, error: 'tasks_incomplete' })
  expect(update).not.toHaveBeenCalled()
})
