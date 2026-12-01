// @vitest-environment jsdom
import React from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { HabitCard } from './HabitCard'
import en from '../../../public/locales/en/experience.json'
import resources from '../../../public/locales/en/resources.json'
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { language: 'en', resolvedLanguage: 'en' },
    t: (key: string, vars: any = {}) => {
      const [ns, path] = key.includes(':')
        ? key.split(':')
        : ['experience', key]
      const value =
        path
          .split('.')
          .reduce(
            (value: any, part) => value?.[part],
            ns === 'resources' ? resources : en,
          ) || key
      return String(value).replace(/\{\{(\w+)\}\}/g, (_: any, key: string) =>
        String(vars[key] ?? ''),
      )
    },
  }),
}))
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ invalidate: vi.fn() }),
  Link: ({ children }: any) => (
    <a href="/challenges/a/dashboard/impact">{children}</a>
  ),
}))
vi.mock('@/hooks/useHabits', () => ({
  useCheckInHabit: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateHabitInterval: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))
vi.mock('@/hooks/useExperienceClock', () => ({
  useExperienceClock: () => Date.parse('2026-11-26T10:00:00Z'),
}))
vi.mock('./HabitSavingsPanel', () => ({ HabitSavingsDialog: () => null }))
const habit: any = {
  id: 'habit',
  title: 'Share leftovers',
  description: 'Share food with neighbours.',
  timesToCheckIn: 30,
  secondsBetweenCheckIn: 86400,
  progress: {
    totalCompletions: 12,
    currentStreak: 2,
    lastCheckInAt: '2026-11-24T10:00:00Z',
  },
}
const links: any[] = [
  {
    id: 'a',
    title: 'Food challenge',
    habitId: 'habit',
    active: true,
    requiredOccurrences: 3,
    completedOccurrences: 2,
    entries: [],
    tasks: [],
  },
  {
    id: 'b',
    title: 'Community challenge',
    habitId: 'habit',
    active: true,
    requiredOccurrences: 5,
    completedOccurrences: 1,
    entries: [],
    tasks: [],
  },
]
afterEach(() => cleanup())
it('shows the target and progress for each linked challenge without displaying the generic 30 target', () => {
  render(<HabitCard habit={habit} userId="user" links={links} />)
  expect(screen.getByText('2 of 3 occurrences')).toBeTruthy()
  expect(screen.getByText('1 of 5 occurrences')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: en.habits.settings }))
  expect(screen.queryByText(/30/)).toBeNull()
  expect(screen.queryByRole('progressbar')).toBeNull()
  expect(
    screen.getByRole('button', { name: en.habitSavings.latest }),
  ).toBeTruthy()
})
it('supports standalone habits as ongoing tracking without a generic completion target', () => {
  render(<HabitCard habit={habit} userId="user" />)
  fireEvent.click(screen.getByRole('button', { name: en.habits.settings }))
  expect(screen.queryByText(/30/)).toBeNull()
  expect(screen.queryByText(/of 3 occurrences/)).toBeNull()
  expect(
    screen.getByRole('button', { name: en.habitSavings.latest }),
  ).toBeTruthy()
})
