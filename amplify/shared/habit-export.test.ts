import { expect, it } from 'vitest'
import { buildHabitExport } from './habit-export'

const event = (id: string) => ({
  id,
  userId: 'u',
  habitId: 'h',
  occurredAt: '2026-11-25T10:00:00Z',
  challengeIds: ['c'],
  savingsStatus: 'REPORTED',
  savingsDomain: 'Textile',
  savingsEntries: [{ id: 'shirt', co2: 17, amount: 1, waste_type: 'Shirt' }],
})
it('retains explicit and finalized historical scope, and ignores original challenge snapshots for modern slots', () => {
  const events = [event('old'), event('unused')]
  const state = { userId: 'u', challengeId: 'c', selectedHabitId: 'h' }
  const links = [
    { userId: 'u', challengeId: 'c', checkInId: 'old', confirmedByUser: true },
  ]
  const project = (c: any) =>
    buildHabitExport('u', [c], events, links, {}, new Map([['c', 2]]))
  expect(project(state).challengeData[0].habitCheckInIds).toEqual(['old'])
  expect(
    project({ ...state, lcaFinalizedAt: '2026-11-26T10:00:00Z' })
      .challengeData[0].habitCheckInIds,
  ).toEqual(['old', 'unused'])
  expect(
    project({
      ...state,
      habitSlots: [
        { index: 0, checkInId: 'old', manual: true },
        { index: 1, checkInId: null, manual: false },
      ],
    }).challengeData[0].habitCheckInIds,
  ).toEqual(['old'])
  expect(
    project({ ...state, habitSlots: [] }).challengeData[0].habitCheckInIds,
  ).toEqual([])
})
it('does not fabricate missing reports, double-count duplicate slots, or include another user’s check-ins', () => {
  const state = {
    userId: 'u',
    challengeId: 'c',
    selectedHabitId: 'h',
    habitSlots: [
      { index: 0, checkInId: 'old', manual: false },
      { index: 1, checkInId: 'old', manual: false },
      { index: 2, checkInId: 'missing', manual: false },
    ],
  }
  const result = buildHabitExport(
    'u',
    [state],
    [event('old'), { ...event('other'), userId: 'other-user' }],
    [],
    {},
    new Map([['c', 30]]),
  )
  expect(result.challengeData[0]).toMatchObject({
    habitRequiredCompletions: 3,
    habitCompletedOccurrences: 1,
    habitCo2Kg: 17,
  })
  expect(result.challengeHabitOccurrences.map((r) => r.savingsStatus)).toEqual([
    'REPORTED',
    'DUPLICATE_REFERENCE',
    'MISSING_CHECK_IN',
  ])
  expect(result.habitCheckIns).toHaveLength(1)
  expect(result.habitLcaEntries).toHaveLength(1)
})
it('rejects malformed saved product data rather than silently exporting empty LCA', () => {
  expect(() =>
    buildHabitExport(
      'u',
      [],
      [{ ...event('old'), savingsEntries: '{bad json' }],
      [],
      {},
      new Map(),
    ),
  ).toThrow()
})
