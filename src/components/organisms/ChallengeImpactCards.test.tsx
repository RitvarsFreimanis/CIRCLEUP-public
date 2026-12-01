// @vitest-environment jsdom
import React from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { ChallengeImpactCards } from '@/components/organisms/ChallengeImpactCards'
import en from '../../../public/locales/en/experience.json'
vi.mock('@/components/organisms/HabitChallengeSlots', () => ({
  HabitChallengeSlots: () => (
    <section>
      <h2>Habit progress</h2>
    </section>
  ),
}))
const state = vi.hoisted(() => ({ open: vi.fn(), entries: [] as any[] }))
vi.mock('@/components/organisms/ChallengeLcaHelp', () => ({
  ChallengeLcaHelp: () => null,
}))
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: any) => ({
    options,
    useParams: () => ({ id: 'challenge' }),
  }),
  Link: ({ children }: any) => <a>{children}</a>,
}))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { resolvedLanguage: 'en' },
    t: (key: string) =>
      key
        .replace('experience:', '')
        .split('.')
        .reduce((value: any, part) => value?.[part], en) || key,
  }),
}))
vi.mock('@/components/organisms/ChallengeRouteData', () => ({
  useChallengeRouteData: () => ({
    userChallengeData: {
      userId: 'user',
      selectedHabitId: 'habit',
      lcaShownForNodes: [],
      deferredLcaRequests: [],
    },
    country: 'gb',
    outstandingLcaRequests: [],
  }),
}))
vi.mock('@/hooks/useChallengeLcaTasks', () => ({
  useChallengeLcaTasks: () => ({
    data: [
      {
        key: 'task',
        title: 'Use less packaging',
        aliases: ['task:normal'],
        completed: false,
        taskCountry: 'gb',
      },
      {
        key: 'tutorial',
        title: 'Tutorial',
        tutorial: true,
        aliases: ['task:tutorial'],
        completed: false,
        taskCountry: 'gb',
      },
      {
        key: 'tutorial2',
        title: 'Second tutorial',
        tutorial: true,
        aliases: ['task:tutorial2'],
        completed: false,
        taskCountry: 'gb',
      },
    ],
  }),
}))
vi.mock('@/hooks/useLca', () => ({
  useLcaEntriesByChallenge: () => ({
    data: { entries: state.entries, reports: [] },
    isPending: false,
    isError: false,
  }),
}))
vi.mock('@/hooks/useChallengeProgress', () => ({
  useChallengeHabit: () => ({ data: { title: 'Store leftovers' } }),
}))
vi.mock('@/hooks/useHabits', () => ({
  useUserHabitProgress: () => ({ data: { totalCompletions: 0 } }),
}))
vi.mock('@/utils/lcaDialog', () => ({ openChallengeLca: state.open }))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  state.entries = []
})
it('shows each normal task and one shared habit progress overview, including empty savings, without duplicate pencil rows', () => {
  render(<ChallengeImpactCards challengeId="challenge" />)
  expect(
    screen.getByRole('heading', { name: 'Use less packaging' }),
  ).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Tutorial' })).toBeNull()
  expect(screen.getByRole('heading', { name: 'Habit progress' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Second tutorial' })).toBeNull()
  expect(
    screen.getAllByRole('button', { name: en.habitSavings.record }),
  ).toHaveLength(1)
  fireEvent.click(
    screen.getAllByRole('button', { name: en.habitSavings.record })[0],
  )
  expect(state.open.mock.calls[0][0].task.key).toBe('task')
})
it('keeps unassigned historical savings in one accessible card', () => {
  state.entries = [{ id: 'old', waste_type: 'Tomato', amount: 2, co2: 4 }]
  render(<ChallengeImpactCards challengeId="challenge" />)
  expect(
    screen.getByRole('heading', { name: en.unifiedLca.otherSavings }),
  ).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: en.habitSavings.review }))
  expect(state.open).toHaveBeenCalledWith({
    challengeId: 'challenge',
    general: true,
  })
})
