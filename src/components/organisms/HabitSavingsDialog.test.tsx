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
import { HabitSavingsDialog } from '@/components/organisms/HabitSavingsPanel'
import en from '../../../public/locales/en/experience.json'
import forms from '../../../public/locales/en/forms.json'
import common from '../../../public/locales/en/common.json'

const state = vi.hoisted(() => ({ save: vi.fn(), onlyOne: false }))
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as any
const choices = [
  { id: 'latest', occurredAt: '2026-11-26T08:50:00Z', status: 'NONE' },
  { id: 'older', occurredAt: '2026-11-25T08:00:00Z', status: 'REPORTED' },
]
const singleChoice = choices.slice(0, 1)
const reports: any = {
  latest: {
    ...choices[0],
    habitId: 'habit',
    entries: [],
    domain: 'Food',
    version: 1,
  },
  older: {
    ...choices[1],
    habitId: 'habit',
    entries: [
      {
        id: 'bread',
        waste_type: 'Bread',
        category: 'Food',
        amount: 2,
        options: {},
        co2: 4,
        domain: 'Food',
      },
    ],
    domain: 'Food',
    version: 3,
  },
}
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { language: 'en', resolvedLanguage: 'en' },
    t: (key: string) => {
      const [namespace, path] = key.includes(':')
        ? key.split(':')
        : ['experience', key]
      const source =
        namespace === 'forms' ? forms : namespace === 'common' ? common : en
      return (
        path.split('.').reduce((value: any, part) => value?.[part], source) ||
        key
      )
    },
  }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: any) => <a>{children}</a>,
}))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/hooks/useHabitSavings', () => ({
  useSaveHabitSavings: () => ({ mutateAsync: state.save, isPending: false }),
  useHabitSavingsContext: (input: any) => ({
    isPending: false,
    isFetching: false,
    isError: false,
    data: {
      report: reports[input.checkInId || 'latest'],
      checkIns: state.onlyOne ? singleChoice : choices,
      habitTitle: 'Store leftovers',
      locked: false,
      forcedDomain: '',
      domainLocked: false,
      challenges: [],
      previous: [],
      templates: [
        {
          domain: 'Food',
          categoryOptions: [
            { category: 'Food', options: {}, optionGroups: [] },
          ],
          products: [{ category: 'Food', name: 'Bread', unit: 'kg', co2: 2 }],
        },
      ],
    },
  }),
}))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  state.onlyOne = false
})
it('opens the latest check-in and can display an earlier saved report from the tracker', () => {
  render(<HabitSavingsDialog input={{ habitId: 'habit' }} onClose={() => {}} />)
  const select = screen.getByRole('combobox', {
    name: en.unifiedLca.chooseCheckIn,
  }) as HTMLSelectElement
  expect(select.value).toBe('latest')
  expect(screen.getByText(en.habitSavings.noSavingsRecorded)).toBeTruthy()
  fireEvent.change(select, { target: { value: 'older' } })
  expect(screen.getByText('Bread')).toBeTruthy()
  expect(screen.queryByText(en.habitSavings.noSavingsRecorded)).toBeNull()
})
it('saves edits against the selected historical check-in rather than the latest one', async () => {
  state.save.mockResolvedValue({ ...reports.older, version: 4 })
  render(<HabitSavingsDialog input={{ habitId: 'habit' }} onClose={() => {}} />)
  fireEvent.change(
    screen.getByRole('combobox', { name: en.unifiedLca.chooseCheckIn }),
    { target: { value: 'older' } },
  )
  fireEvent.click(screen.getByRole('button', { name: en.habitSavings.edit }))
  const amount = screen.getByRole('spinbutton')
  fireEvent.change(amount, { target: { value: '3' } })
  fireEvent.blur(amount)
  fireEvent.click(screen.getByRole('button', { name: common.save }))
  await waitFor(() => expect(state.save).toHaveBeenCalledOnce())
  expect(state.save.mock.calls[0][0]).toMatchObject({
    checkInId: 'older',
    expectedVersion: 3,
  })
  expect(state.save.mock.calls[0][0].entries[0].amount).toBe(3)
})
it('preserves the calendar-selected check-in and resets to latest after closing and reopening from a habit card', () => {
  const { rerender } = render(
    <HabitSavingsDialog input={{ checkInId: 'older' }} onClose={() => {}} />,
  )
  expect(
    (
      screen.getByRole('combobox', {
        name: en.unifiedLca.chooseCheckIn,
      }) as HTMLSelectElement
    ).value,
  ).toBe('older')
  rerender(<HabitSavingsDialog input={null} onClose={() => {}} />)
  rerender(
    <HabitSavingsDialog input={{ habitId: 'habit' }} onClose={() => {}} />,
  )
  expect(
    (
      screen.getByRole('combobox', {
        name: en.unifiedLca.chooseCheckIn,
      }) as HTMLSelectElement
    ).value,
  ).toBe('latest')
})
it('prevents switching to another check-in while saving', async () => {
  let finish!: (value: any) => void
  state.save.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  render(
    <HabitSavingsDialog input={{ checkInId: 'older' }} onClose={() => {}} />,
  )
  fireEvent.click(screen.getByRole('button', { name: en.habitSavings.edit }))
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '3' } })
  fireEvent.click(screen.getByRole('button', { name: common.save }))
  await waitFor(() => expect(state.save).toHaveBeenCalledOnce())
  const select = screen.getByRole('combobox', {
    name: en.unifiedLca.chooseCheckIn,
  }) as HTMLSelectElement
  await waitFor(() => expect(select.disabled).toBe(true))
  finish({ ...reports.older, version: 4 })
  await waitFor(() => expect(select.disabled).toBe(false))
})
it('does not show a history selector when the habit has only one check-in', () => {
  state.onlyOne = true
  render(<HabitSavingsDialog input={{ habitId: 'habit' }} onClose={() => {}} />)
  expect(
    screen.queryByRole('combobox', { name: en.unifiedLca.chooseCheckIn }),
  ).toBeNull()
})
