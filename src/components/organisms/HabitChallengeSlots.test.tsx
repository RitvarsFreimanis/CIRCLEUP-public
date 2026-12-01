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
import { HabitChallengeSlots } from './HabitChallengeSlots'
import { HabitCheckInMemberships } from './HabitCheckInMemberships'
import en from '../../../public/locales/en/experience.json'
import common from '../../../public/locales/en/common.json'
const state = vi.hoisted(() => ({ update: vi.fn() }))
const report = (id: string, status = 'REPORTED'): any => ({
  id,
  habitId: 'habit',
  occurredAt: '2026-11-26T10:00:00Z',
  status,
  version: 3,
  domain: 'Food',
  entries: status === 'REPORTED' ? [{ id: 'bread', co2: 3 }] : [],
})
const context: any = {
  legacy: false,
  challengeId: 'a',
  habitId: 'habit',
  habitTitle: 'Share leftovers',
  required: 3,
  completed: 2,
  version: 7,
  locked: false,
  changed: false,
  tasks: [],
  slots: [
    { index: 0, checkInId: 'one', manual: false, report: report('one') },
    {
      index: 1,
      checkInId: 'two',
      manual: false,
      report: report('two', 'UNREPORTED'),
    },
    { index: 2, checkInId: null, manual: false, report: null },
  ],
  checkIns: ['one', 'two', 'older'].map((id) => ({
    id,
    occurredAt: '2026-11-26T10:00:00Z',
    status: 'REPORTED',
    version: 3,
    eligible: id !== 'older',
  })),
}
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { resolvedLanguage: 'en' },
    t: (key: string, vars: any = {}) => {
      const [namespace, path] = key.includes(':')
        ? key.split(':')
        : ['experience', key]
      return String(
        path
          .split('.')
          .reduce(
            (value: any, part) => value?.[part],
            namespace === 'common' ? common : en,
          ) || key,
      ).replace(/\{\{(\w+)\}\}/g, (_: any, k: string) => String(vars[k] ?? ''))
    },
  }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: any) => <a href="/resources/habits/a">{children}</a>,
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/hooks/useHabitChallengeSlots', () => ({
  useHabitChallengeSlots: () => ({ data: context }),
  useUpdateHabitChallengeSlot: () => ({
    mutateAsync: state.update,
    isPending: false,
  }),
}))
vi.mock('@/hooks/useHabitSavings', () => ({
  useHabitSavingsContext: ({ checkInId }: any, enabled: boolean) => ({
    data: enabled ? { report: report(checkInId) } : null,
    isPending: false,
    isFetching: false,
    isError: false,
  }),
}))
vi.mock('./HabitSavingsPanel', () => ({
  HabitSavingsPanel: ({ context }: any) => (
    <div data-testid="editor">{context.report.id}</div>
  ),
  SavingsRows: ({ report }: any) => (
    <div data-testid="preview">{report.id}</div>
  ),
}))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})
it('shows completion and LCA statuses independently for every required occurrence', () => {
  render(<HabitChallengeSlots challengeId="a" context={context} />)
  expect(screen.getByText('2 of 3 occurrences')).toBeTruthy()
  for (const status of ['empty', 'waitingLca', 'reported'] as const)
    expect(screen.getByText(en.habitSlots.status[status])).toBeTruthy()
  expect(screen.getAllByRole('listitem')).toHaveLength(3)
  expect(state.update).not.toHaveBeenCalled()
})
it('opens the canonical report for the selected occurrence, including an unanswered LCA', () => {
  render(<HabitChallengeSlots challengeId="a" context={context} />)
  fireEvent.click(screen.getByRole('button', { name: en.habitSavings.record }))
  expect(screen.getByTestId('editor').textContent).toBe('two')
})
it('lets users fill an empty slot with an older event while excluding occurrences used by other slots', async () => {
  state.update.mockResolvedValue(context)
  render(<HabitChallengeSlots challengeId="a" context={context} />)
  fireEvent.click(
    screen.getByRole('button', { name: en.habitSlots.chooseEarlier }),
  )
  const select = screen.getByRole('combobox') as HTMLSelectElement
  expect(
    Array.from(select.options)
      .filter((o) => o.value)
      .map((o) => o.value),
  ).toEqual(['older'])
  fireEvent.change(select, { target: { value: 'older' } })
  expect(screen.getByTestId('preview').textContent).toBe('older')
  fireEvent.click(screen.getByRole('button', { name: en.habitSlots.include }))
  await waitFor(() =>
    expect(state.update).toHaveBeenCalledWith({
      challengeId: 'a',
      slotIndex: 2,
      checkInId: 'older',
      expectedVersion: 7,
      expectedReportVersion: 3,
    }),
  )
})
it('offers the tracker with empty placeholders and keeps finalized occurrences read-only', () => {
  const empty = {
    ...context,
    completed: 0,
    slots: context.slots.map((s: any) => ({
      ...s,
      checkInId: null,
      report: null,
    })),
    checkIns: [],
  }
  const { rerender } = render(
    <HabitChallengeSlots challengeId="a" context={empty} />,
  )
  expect(screen.getByText('0 of 3 occurrences')).toBeTruthy()
  expect(
    screen.getByRole('link', { name: en.unifiedLca.openHabit }),
  ).toBeTruthy()
  expect(screen.queryByRole('combobox')).toBeNull()
  rerender(
    <HabitChallengeSlots
      challengeId="a"
      context={{ ...context, locked: true }}
    />,
  )
  expect(
    screen.queryByRole('button', { name: en.habitSlots.remove }),
  ).toBeNull()
  expect(
    screen.queryByRole('button', { name: en.habitSlots.replace }),
  ).toBeNull()
  expect(
    screen.getByRole('button', { name: en.habitSavings.review }),
  ).toBeTruthy()
})
it('shows challenge membership at check-in and allows adding an older occurrence or excluding an included one', async () => {
  state.update.mockResolvedValue(context)
  const memberships = [
    {
      challengeId: 'a',
      title: 'Challenge A',
      required: 3,
      completed: 2,
      version: 7,
      locked: false,
      slots: context.slots,
      includedIndex: 0,
    },
    {
      challengeId: 'b',
      title: 'Challenge B',
      required: 2,
      completed: 1,
      version: 2,
      locked: false,
      slots: [
        { index: 0, checkInId: 'other', manual: false },
        { index: 1, checkInId: null, manual: false },
      ],
      includedIndex: null,
    },
  ]
  render(
    <HabitCheckInMemberships
      memberships={memberships}
      checkInId="one"
      reportVersion={3}
    />,
  )
  const a = screen.getByRole('checkbox', {
    name: /Challenge A/,
  }) as HTMLInputElement
  const b = screen.getByRole('checkbox', {
    name: /Challenge B/,
  }) as HTMLInputElement
  expect(a.checked).toBe(true)
  expect(b.checked).toBe(false)
  fireEvent.click(b)
  await waitFor(() =>
    expect(state.update).toHaveBeenCalledWith({
      challengeId: 'b',
      slotIndex: 1,
      checkInId: 'one',
      expectedVersion: 2,
      expectedReportVersion: 3,
    }),
  )
  fireEvent.click(a)
  await waitFor(() =>
    expect(state.update).toHaveBeenCalledWith({
      challengeId: 'a',
      slotIndex: 0,
      checkInId: null,
      expectedVersion: 7,
    }),
  )
})
