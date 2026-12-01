// @vitest-environment jsdom
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { LcaProductForm } from '@/components/organisms/LcaProductForm'
import { HabitSavingsPanel } from '@/components/organisms/HabitSavingsPanel'
import { uniqueImpact } from '@/utils/habitOverview'
import en from '../../../public/locales/en/experience.json'
import forms from '../../../public/locales/en/forms.json'
import common from '../../../public/locales/en/common.json'

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as any

const state = vi.hoisted(() => ({ save: vi.fn() }))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { language: 'en', resolvedLanguage: 'en' },
    t: (key: string, values: any = {}) => {
      const [namespace, name] = key.includes(':')
        ? key.split(':')
        : ['experience', key]
      const source =
        namespace === 'forms' ? forms : namespace === 'common' ? common : en
      return String(
        name
          .split('.')
          .reduce((obj: any, part: string) => obj?.[part], source) ||
          values.defaultValue ||
          key,
      ).replace(
        /\{\{(\w+)\}\}/g,
        (_: any, field: string) => values[field] || '',
      )
    },
  }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: any) => <a>{children}</a>,
}))
vi.mock('@/hooks/useHabitSavings', () => ({
  useSaveHabitSavings: () => ({ mutateAsync: state.save, isPending: false }),
  useHabitSavingsContext: () => ({ data: null }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})
const row = {
  id: 'bread',
  category: 'Food',
  waste_type: 'Bread',
  options: {},
  amount: 2,
  co2: 4,
}
const context: any = {
  report: {
    id: 'current',
    habitId: 'habit',
    occurredAt: '2026-11-24T12:00:00Z',
    status: 'UNREPORTED',
    domain: '',
    version: 0,
    entries: [],
  },
  habitTitle: 'Use leftovers',
  locked: false,
  domainLocked: false,
  forcedDomain: '',
  challenges: [],
  templates: [
    {
      domain: 'Food',
      categoryOptions: [{ category: 'Food', options: {}, optionGroups: [] }],
      products: [{ category: 'Food', name: 'Bread', unit: 'kg', co2: 2 }],
    },
  ],
  previous: [
    {
      id: 'previous',
      habitId: 'habit',
      occurredAt: '2026-11-23T12:00:00Z',
      status: 'REPORTED',
      domain: 'Food',
      version: 1,
      entries: [row],
    },
  ],
}

describe('check-in savings editor', () => {
  it('shows the previous report and copies its amounts without saving until explicitly confirmed', async () => {
    const confirm = vi.fn()
    state.save.mockImplementation(async (input: any) => ({
      ...context.report,
      status: 'REPORTED',
      entries: input.entries,
      version: 1,
    }))
    render(<HabitSavingsPanel context={context} onConfirm={confirm} />)
    expect(screen.getByText('Bread')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: en.habitSavings.same }))
    expect(state.save).not.toHaveBeenCalled()
    expect(confirm).not.toHaveBeenCalled()
    const amount = screen.getByRole('spinbutton') as HTMLInputElement
    expect(amount.value).toBe('2')
    fireEvent.change(amount, { target: { value: '3' } })
    fireEvent.blur(amount)
    fireEvent.click(screen.getByRole('button', { name: common.save }))
    await waitFor(() => expect(state.save).toHaveBeenCalledOnce())
    const input = state.save.mock.calls[0][0]
    expect(input.checkInId).toBe('current')
    expect(input.expectedVersion).toBe(0)
    expect(input.entries[0].amount).toBe(3)
    expect(input.entries[0].id).not.toBe('bread')
    await waitFor(() => expect(confirm).toHaveBeenCalledOnce())
  })
  it('confirms an existing report without a second savings write', async () => {
    const confirm = vi.fn()
    const existing = {
      ...context,
      report: {
        ...context.report,
        entries: [row],
        domain: 'Food',
        status: 'REPORTED',
        version: 1,
      },
    }
    render(<HabitSavingsPanel context={existing} onConfirm={confirm} />)
    fireEvent.click(
      screen.getByRole('button', { name: en.habitSavings.useReport }),
    )
    await waitFor(() => expect(confirm).toHaveBeenCalledWith(existing.report))
    expect(state.save).not.toHaveBeenCalled()
  })
  it('allows reading and linking a finalized report while preventing edits', async () => {
    const confirm = vi.fn()
    render(
      <HabitSavingsPanel
        context={{
          ...context,
          locked: true,
          report: {
            ...context.report,
            entries: [row],
            status: 'REPORTED',
            domain: 'Food',
          },
        }}
        onConfirm={confirm}
      />,
    )
    expect(screen.getByText(en.habitSavings.locked)).toBeTruthy()
    expect(
      screen.queryByRole('button', { name: en.habitSavings.edit }),
    ).toBeNull()
    expect(
      screen.queryByRole('button', { name: en.habitSavings.noSavings }),
    ).toBeNull()
    fireEvent.click(
      screen.getByRole('button', { name: en.habitSavings.useReport }),
    )
    await waitFor(() => expect(confirm).toHaveBeenCalledOnce())
  })
  it('records no savings separately from leaving the report unanswered', async () => {
    state.save.mockResolvedValue({ ...context.report, status: 'NONE' })
    render(<HabitSavingsPanel context={context} />)
    expect(state.save).not.toHaveBeenCalled()
    fireEvent.click(
      screen.getByRole('button', { name: en.habitSavings.noSavings }),
    )
    await waitFor(() =>
      expect(state.save).toHaveBeenCalledWith({
        checkInId: 'current',
        domain: 'Food',
        status: 'NONE',
        entries: [],
        expectedVersion: 0,
      }),
    )
  })
  it('retains the draft version when a background refresh finds a newer report', async () => {
    state.save.mockResolvedValue({
      ...context.report,
      status: 'REPORTED',
      version: 1,
    })
    const { rerender } = render(<HabitSavingsPanel context={context} />)
    fireEvent.click(screen.getByRole('button', { name: en.habitSavings.same }))
    rerender(
      <HabitSavingsPanel
        context={{
          ...context,
          report: {
            ...context.report,
            status: 'REPORTED',
            version: 1,
            entries: [row],
          },
        }}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: common.save }))
    await waitFor(() => expect(state.save).toHaveBeenCalledOnce())
    expect(state.save.mock.calls[0][0].expectedVersion).toBe(0)
  })
  it('keeps products from multiple domains in one save', async () => {
    const templates = [
      ...context.templates,
      {
        domain: 'Textile',
        categoryOptions: [
          { category: 'Clothes', options: {}, optionGroups: [] },
        ],
        products: [
          { category: 'Clothes', name: 'Dress', unit: 'items', co2: 3 },
        ],
      },
    ]
    const submit = vi.fn(async (_entries: any[]) => {})
    render(
      <LcaProductForm
        data={templates[0]}
        templates={templates}
        defaultDomain="Food"
        allowUnchanged
        initialEntries={[
          { ...row, domain: 'Food' },
          {
            ...row,
            id: 'dress',
            domain: 'Textile',
            category: 'Clothes',
            waste_type: 'Dress',
            amount: 1,
          },
        ]}
        onSaveEntries={submit}
      />,
    )
    expect(
      screen.getAllByRole('combobox', { name: en.habitSavings.domain }),
    ).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: common.save }))
    await waitFor(() => expect(submit).toHaveBeenCalledOnce())
    expect(submit.mock.calls[0][0].map((entry: any) => entry.domain)).toEqual([
      'Food',
      'Textile',
    ])
  })
  it('switches one product domain without removing another product', () => {
    const templates = [
      ...context.templates,
      {
        domain: 'Textile',
        categoryOptions: [
          { category: 'Clothes', options: {}, optionGroups: [] },
        ],
        products: [
          { category: 'Clothes', name: 'Dress', unit: 'items', co2: 3 },
        ],
      },
    ]
    render(
      <LcaProductForm
        data={templates[0]}
        templates={templates}
        defaultDomain="Food"
        allowUnchanged
        initialEntries={[
          { ...row, domain: 'Food' },
          {
            ...row,
            id: 'dress',
            domain: 'Textile',
            category: 'Clothes',
            waste_type: 'Dress',
            amount: 1,
          },
        ]}
        onSaveEntries={async () => {}}
      />,
    )
    const selects = screen.getAllByRole('combobox', {
      name: en.habitSavings.domain,
    })
    fireEvent.change(selects[1], { target: { value: 'Food' } })
    expect((selects[0] as HTMLSelectElement).value).toBe('Food')
    expect(screen.getByText('Bread')).toBeTruthy()
    expect(
      (screen.getAllByRole('spinbutton')[0] as HTMLInputElement).value,
    ).toBe('2')
  })
  it('counts a shared report once and keeps separate challenge entries', () => {
    const links: any[] = [
      {
        id: 'a',
        entries: [
          { id: 'bread', reportId: 'shared', co2: 4 },
          { id: 'legacy', co2: 2 },
        ],
      },
      {
        id: 'b',
        entries: [
          { id: 'bread', reportId: 'shared', co2: 4 },
          { id: 'legacy', co2: 3 },
        ],
      },
    ]
    expect(uniqueImpact(links)).toBe(9)
  })
})
