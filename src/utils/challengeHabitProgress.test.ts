import { expect, it } from 'vitest'
import { challengeHabitProgress } from './challengeHabitProgress'
it('shows the per-challenge count and unique included occurrences, independent of generic and lifetime totals', () => {
  const state = {
    userId: 'user',
    challengeId: 'a',
    selectedHabitId: 'habit',
    timesToCheckIn: 30,
    totalCompletions: 100,
    habitSlots: [
      { index: 0, checkInId: 'one', manual: false },
      { index: 1, checkInId: 'two', manual: false },
      { index: 2, checkInId: null, manual: false },
    ],
  }
  expect(challengeHabitProgress(state, 3)).toEqual({
    requiredOccurrences: 3,
    completedOccurrences: 2,
  })
  expect(
    challengeHabitProgress(
      {
        ...state,
        challengeId: 'b',
        habitSlots: [
          { index: 0, checkInId: 'one', manual: false },
          { index: 1, checkInId: null, manual: false },
        ],
      },
      2,
    ),
  ).toEqual({ requiredOccurrences: 2, completedOccurrences: 1 })
})
it('retains the frozen target of a finalized challenge and does not count a duplicated occurrence twice', () => {
  const state = {
    userId: 'user',
    challengeId: 'a',
    selectedHabitId: 'habit',
    lcaFinalizedAt: '2026-11-26T10:00:00Z',
    habitSlots: [
      { index: 0, checkInId: 'one', manual: false },
      { index: 1, checkInId: 'one', manual: false },
    ],
  }
  expect(challengeHabitProgress(state, 9)).toEqual({
    requiredOccurrences: 2,
    completedOccurrences: 1,
  })
})
it('counts legacy linked occurrences even when LCA is still unanswered, without using lifetime history', () => {
  const state = {
    userId: 'user',
    challengeId: 'a',
    selectedHabitId: 'habit',
    active: true,
    totalCompletions: 30,
  }
  const events = [
    {
      id: 'one',
      userId: 'user',
      habitId: 'habit',
      savingsStatus: 'UNREPORTED',
    },
    {
      id: 'other',
      userId: 'user',
      habitId: 'habit',
      savingsStatus: 'REPORTED',
    },
  ]
  const links = [
    {
      userId: 'user',
      challengeId: 'a',
      checkInId: 'one',
      confirmedByUser: true,
    },
  ]
  expect(challengeHabitProgress(state, 3, events, links)).toEqual({
    requiredOccurrences: 3,
    completedOccurrences: 1,
  })
})
