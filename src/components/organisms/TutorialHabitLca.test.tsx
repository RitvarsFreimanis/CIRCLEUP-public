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
import { TutorialHabitLca } from './TutorialHabitLca'
import en from '../../../public/locales/en/experience.json'
import common from '../../../public/locales/en/common.json'
const state = vi.hoisted(() => ({ select: vi.fn(), invalidate: vi.fn() }))
const choices = [
  { id: 'first', occurredAt: '2026-11-25T08:00:00Z', status: 'REPORTED' },
  { id: 'second', occurredAt: '2026-11-26T08:00:00Z', status: 'UNREPORTED' },
]
const report = (id: string): any => ({
  ...choices.find((item) => item.id === id),
  habitId: 'habit',
  entries: [],
  version: id === 'first' ? 3 : 0,
  domain: 'Food',
})
const context: any = {
  report: report('first'),
  checkIns: choices,
  linked: false,
  linkedCheckInId: null,
  selectionLocked: false,
  habitTitle: 'Store leftovers',
  challenges: [],
  previous: [],
  templates: [],
}
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { resolvedLanguage: 'en' },
    t: (key: string) => {
      const [namespace, path] = key.includes(':')
        ? key.split(':')
        : ['experience', key]
      return (
        path
          .split('.')
          .reduce(
            (value: any, part) => value?.[part],
            namespace === 'common' ? common : en,
          ) || key
      )
    },
  }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: any) => <a href="/resources/habits">{children}</a>,
  useRouter: () => ({ invalidate: state.invalidate }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/hooks/useHabitSavings', () => ({
  useSelectTutorialCheckIn: () => ({
    mutateAsync: state.select,
    isPending: false,
  }),
  useHabitSavingsContext: ({ checkInId }: any, enabled: boolean) => ({
    isPending: false,
    isFetching: false,
    data: enabled ? { ...context, report: report(checkInId) } : null,
  }),
}))
vi.mock('@/components/organisms/HabitSavingsPanel', () => ({
  SavingsRows: ({ report }: any) => (
    <div data-testid="preview">{report.id}</div>
  ),
  HabitSavingsPanel: ({ context }: any) => (
    <div data-testid="editor">{context.report.id}</div>
  ),
}))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})
it('requires an explicit choice and confirmation, with no write on opening or previewing a report', async () => {
  state.select.mockResolvedValue({ checkInId: 'second' })
  render(
    <TutorialHabitLca
      context={context}
      challengeId="challenge"
      requestId="task:node"
      pending
    />,
  )
  const button = screen.getByRole('button', {
    name: en.unifiedLca.confirmOccurrence,
  }) as HTMLButtonElement
  expect(button.disabled).toBe(true)
  expect(state.select).not.toHaveBeenCalled()
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: 'second' },
  })
  expect(screen.getByTestId('preview').textContent).toBe('second')
  expect(screen.queryByTestId('editor')).toBeNull()
  expect(state.select).not.toHaveBeenCalled()
  fireEvent.click(button)
  await waitFor(() =>
    expect(state.select).toHaveBeenCalledWith({
      challengeId: 'challenge',
      requestId: 'task:node',
      checkInId: 'second',
      expectedVersion: 0,
      expectedCheckInId: null,
    }),
  )
  await waitFor(() =>
    expect(screen.getByTestId('editor').textContent).toBe('second'),
  )
})
it('shows the selected canonical report and changes the pointer only after another deliberate confirmation', async () => {
  render(
    <TutorialHabitLca
      context={{ ...context, linked: true, linkedCheckInId: 'first' }}
      challengeId="challenge"
      requestId="task:node"
      pending={false}
    />,
  )
  expect(screen.getByTestId('editor').textContent).toBe('first')
  expect(screen.queryByRole('combobox')).toBeNull()
  fireEvent.click(
    screen.getByRole('button', { name: en.unifiedLca.changeOccurrence }),
  )
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: 'second' },
  })
  expect(state.select).not.toHaveBeenCalled()
  fireEvent.click(
    screen.getByRole('button', { name: en.unifiedLca.confirmOccurrence }),
  )
  await waitFor(() =>
    expect(state.select).toHaveBeenCalledWith(
      expect.objectContaining({
        checkInId: 'second',
        expectedCheckInId: 'first',
      }),
    ),
  )
})
it('previews the only occurrence without a dropdown and still requires explicit confirmation', async () => {
  state.select.mockResolvedValue({ checkInId: 'first' })
  render(
    <TutorialHabitLca
      context={{ ...context, checkIns: choices.slice(0, 1) }}
      challengeId="challenge"
      requestId="task:node"
      pending
    />,
  )
  expect(screen.queryByRole('combobox')).toBeNull()
  expect(screen.getByTestId('preview').textContent).toBe('first')
  expect(state.select).not.toHaveBeenCalled()
  fireEvent.click(
    screen.getByRole('button', { name: en.unifiedLca.confirmOccurrence }),
  )
  await waitFor(() =>
    expect(state.select).toHaveBeenCalledWith(
      expect.objectContaining({ checkInId: 'first', expectedVersion: 3 }),
    ),
  )
})
it('offers the habit tracker without occurrence-selection language when nothing has been done yet', () => {
  render(
    <TutorialHabitLca
      context={{ ...context, checkIns: [], report: null, needsCheckIn: true }}
      challengeId="challenge"
      requestId="task:node"
      pending
    />,
  )
  expect(screen.getByText(en.unifiedLca.needHabit)).toBeTruthy()
  expect(
    screen.getByRole('link', { name: en.unifiedLca.openHabit }),
  ).toBeTruthy()
  expect(screen.queryByText(en.unifiedLca.selectOccurrence)).toBeNull()
  expect(screen.queryByText(en.unifiedLca.tutorialNote)).toBeNull()
  expect(screen.queryByRole('combobox')).toBeNull()
  expect(
    screen.queryByRole('button', { name: en.unifiedLca.confirmOccurrence }),
  ).toBeNull()
  expect(state.select).not.toHaveBeenCalled()
})
it('preserves the selection after final review and offers habit tracking when no dated check-in exists', () => {
  const { rerender } = render(
    <TutorialHabitLca
      context={{
        ...context,
        linked: true,
        selectionLocked: true,
        linkedCheckInId: 'first',
      }}
      challengeId="challenge"
      requestId="task:node"
      pending={false}
    />,
  )
  expect(screen.getByTestId('editor').textContent).toBe('first')
  expect(
    screen.queryByRole('button', { name: en.unifiedLca.changeOccurrence }),
  ).toBeNull()
  rerender(
    <TutorialHabitLca
      context={{ ...context, needsCheckIn: true }}
      challengeId="challenge"
      requestId="task:node"
      pending
    />,
  )
  expect(
    screen.getByRole('link', { name: en.unifiedLca.openHabit }),
  ).toBeTruthy()
  expect(screen.queryByRole('combobox')).toBeNull()
})
