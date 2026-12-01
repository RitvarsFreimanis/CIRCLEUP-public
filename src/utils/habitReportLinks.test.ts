import { expect, it } from 'vitest'
import { reportLinksForChallenge } from './habitReportLinks'
it('includes only explicit pointers for ongoing challenges and deduplicates by occurrence identity', () => {
  const state = { userId: 'u', challengeId: 'c', selectedHabitId: 'h' }
  const event = { id: 'e', userId: 'u', habitId: 'h', challengeIds: ['c'] }
  const link = { userId: 'u', challengeId: 'c', checkInId: 'e' }
  expect(reportLinksForChallenge(state, event, [link])).toBe(false)
  expect(
    reportLinksForChallenge(state, event, [{ ...link, confirmedByUser: true }]),
  ).toBe(true)
  expect(
    reportLinksForChallenge(state, { ...event, id: 'other' }, [
      { ...link, confirmedByUser: true },
    ]),
  ).toBe(false)
  expect(
    reportLinksForChallenge(state, { ...event, userId: 'other' }, [
      { ...link, confirmedByUser: true },
    ]),
  ).toBe(false)
})
it('preserves finalized historical scope but keeps explicitly reviewed challenges limited to selected occurrences', () => {
  const state = {
    userId: 'u',
    challengeId: 'c',
    selectedHabitId: 'h',
    lcaFinalizedAt: '2026-11-26T12:00:00Z',
  }
  const event = { id: 'e', userId: 'u', habitId: 'h', challengeIds: ['c'] }
  expect(reportLinksForChallenge(state, event, [])).toBe(true)
  expect(
    reportLinksForChallenge({ ...state, explicitHabitLinks: true }, event, []),
  ).toBe(false)
})
