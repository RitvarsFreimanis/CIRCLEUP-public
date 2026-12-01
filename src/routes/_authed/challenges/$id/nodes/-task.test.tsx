// @vitest-environment jsdom
import React, { useEffect } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { Route } from './task'
import challenges from '../../../../../../public/locales/en/challenges.json'
const state = vi.hoisted(() => ({ completed: false, progress: vi.fn() }))
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  createFileRoute: () => (options: any) => ({
    options,
    useParams: () => ({ id: 'challenge' }),
  }),
  useMatches: () => [{ context: { userId: 'user', userCountry: 'gb' } }],
}))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) =>
      key.split('.').reduce((value: any, part) => value?.[part], challenges) ||
      key,
  }),
}))
vi.mock('@/components/organisms/ChallengeRouteData', () => ({
  useChallengeRouteData: () => ({
    currentNode: { id: 'guide', type: 'task', contentCode: 'habit-guide' },
    country: 'gb',
    userChallengeData: { selectedHabitId: 'habit' },
    canGoBack: false,
  }),
}))
vi.mock('@/hooks/useNodeContent', () => ({
  useNodeContent: () => ({ data: { tutorial: true } }),
}))
vi.mock('@/hooks/useChallengeProgress', () => ({
  useSecureChallengeProgression: () => ({
    progressChallengeAsync: state.progress,
    isLoading: false,
  }),
}))
vi.mock('@/components/organisms/ClearBg', () => ({ ClearBg: () => null }))
vi.mock('@/components/organisms/Header', () => ({ Header: () => null }))
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))
vi.mock('@/components/organisms/TaskCard', () => ({
  TaskCard: (props: any) => {
    useEffect(() => {
      let active = true
      void Promise.resolve().then(() => {
        if (active) {
          props.onTaskCompleteChange(state.completed)
        }
      })
      return () => {
        active = false
      }
    }, [state.completed])
    return <div>Habit instructions</div>
  },
}))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  state.completed = false
})
it('offers do-later without waiting for instructional steps to be saved and does not request habit completion', async () => {
  state.progress.mockResolvedValue({ success: true })
  const Component = Route.options.component as React.ComponentType & {
    preload?: () => Promise<unknown>
  }
  await Component.preload?.()
  render(
    <React.Suspense fallback={<div>Loading</div>}>
      <Component />
    </React.Suspense>,
  )
  fireEvent.click(
    await screen.findByRole('button', { name: challenges.flow.doLater }),
  )
  await waitFor(() =>
    expect(state.progress).toHaveBeenCalledWith({
      actionType: 'CONTINUE',
      actionData: { taskCompleted: false, isTutorial: true },
    }),
  )
  expect(screen.queryByRole('dialog')).toBeNull()
})
it('uses Continue after a selected occurrence has completed the habit', async () => {
  state.completed = true
  state.progress.mockResolvedValue({ success: true })
  const Component = Route.options.component as React.ComponentType & {
    preload?: () => Promise<unknown>
  }
  await Component.preload?.()
  render(
    <React.Suspense fallback={<div>Loading</div>}>
      <Component />
    </React.Suspense>,
  )
  fireEvent.click(
    await screen.findByRole('button', { name: challenges.continue }),
  )
  await waitFor(() =>
    expect(state.progress).toHaveBeenCalledWith({
      actionType: 'CONTINUE',
      actionData: { taskCompleted: true, isTutorial: true },
    }),
  )
  expect(
    screen.queryByRole('button', { name: challenges.flow.doLater }),
  ).toBeNull()
})
