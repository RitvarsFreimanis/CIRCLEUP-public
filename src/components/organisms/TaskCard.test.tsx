// @vitest-environment jsdom
import React from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { TaskCard } from './TaskCard'
import en from '../../../public/locales/en/challenges.json'
const state = vi.hoisted(() => ({
  tutorial: true,
  completed: false,
  update: vi.fn(),
  open: vi.fn(),
  changed: vi.fn(),
}))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) =>
      key
        .replace('challenges:', '')
        .split('.')
        .reduce((value: any, part) => value?.[part], en) || key,
  }),
}))
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({
    state: { location: { pathname: '/challenges/challenge/nodes/task' } },
  }),
}))
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))
vi.mock('@/hooks/useCompletedTaskLca', () => ({
  useCompletedTaskLca: () => ({ feedback: null, record: vi.fn() }),
}))
vi.mock('@/hooks/useHabitChallengeSlots', () => ({
  useHabitChallengeSlots: () => ({ data: null }),
}))
vi.mock('@/utils/lcaDialog', () => ({
  openChallengeLca: (value: any) => state.open(value),
}))
vi.mock('@/hooks/useContent', () => ({
  useContentByType: () => ({
    isLoading: false,
    data: {
      block_data: {
        type: 'task',
        data: {
          taskName: 'Store leftovers',
          tutorial: state.tutorial,
          steps: [
            {
              description: 'How to store leftovers',
              submission: { type: 'none' },
            },
          ],
        },
      },
    },
  }),
}))
vi.mock('@/utils/amplifyClient', () => ({
  amplifyClient: {
    models: {
      UserTaskProgress: {
        get: async () => ({
          data: {
            userId: 'u',
            challengeId: 'challenge',
            taskCode: 'guide',
            taskCountry: 'gb',
            completed: state.completed,
            stepSubmissions: state.tutorial ? {} : { '0': true },
          },
        }),
        update: (value: any) => state.update(value),
      },
      ChallengeNode: { list: async () => ({ data: [{ id: 'guide-node' }] }) },
      UserChallengeData: {
        get: async () => ({ data: { currentNodeId: 'guide-node' } }),
      },
    },
  },
}))
// Rendering instructions deliberately does not save step answers or complete a habit.
vi.mock('./TaskStep', () => ({
  TaskStep: ({ step }: any) => <div>{step.description}</div>,
}))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  state.tutorial = true
  state.completed = false
})
it('shows instructions and one review action before or after the habit is completed, without marking the habit done on open', async () => {
  render(
    <TaskCard
      taskCode="guide"
      taskCountry="gb"
      userId="u"
      challengeId="challenge"
      onTaskCompleteChange={state.changed}
    />,
  )
  expect(await screen.findByText('How to store leftovers')).toBeTruthy()
  expect(screen.getByText(en.flow.habitGuideDescription)).toBeTruthy()
  expect(state.update).not.toHaveBeenCalled()
  fireEvent.click(
    screen.getByRole('button', { name: en.flow.openHabitSavings }),
  )
  await waitFor(() =>
    expect(state.open).toHaveBeenCalledWith({
      challengeId: 'challenge',
      requestId: 'task:guide-node',
    }),
  )
  expect(state.update).not.toHaveBeenCalled()
  expect(
    screen.queryByRole('button', { name: en.selectHabitOccurrence }),
  ).toBeNull()
})
it('keeps the guide readable for an already completed habit and describes the badge as a habit goal', async () => {
  state.completed = true
  render(
    <TaskCard
      taskCode="guide"
      taskCountry="gb"
      userId="u"
      challengeId="challenge"
    />,
  )
  expect(await screen.findByText(en.flow.habitGoalReached)).toBeTruthy()
  expect(screen.getByText('How to store leftovers')).toBeTruthy()
  expect(
    screen.getByRole('button', { name: en.flow.openHabitSavings }),
  ).toBeTruthy()
  expect(state.update).not.toHaveBeenCalled()
})
it('retains the ordinary task completion action', async () => {
  state.tutorial = false
  state.update.mockImplementation(async (input: any) => ({ data: input }))
  render(
    <TaskCard
      taskCode="guide"
      taskCountry="gb"
      userId="u"
      challengeId="challenge"
      onTaskCompleteChange={state.changed}
    />,
  )
  fireEvent.click(
    await screen.findByRole('button', { name: 'common:completeTask' }),
  )
  await waitFor(() =>
    expect(state.update).toHaveBeenCalledWith(
      expect.objectContaining({ completed: true, challengeId: 'challenge' }),
    ),
  )
  expect(state.open).not.toHaveBeenCalled()
  expect(screen.queryByText(en.flow.habitGuideDescription)).toBeNull()
})
