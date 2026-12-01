// @vitest-environment jsdom
import React from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ChallengeLcaDialog } from '@/components/organisms/ChallengeLcaDialog'
import en from '../../../public/locales/en/experience.json'
const state = vi.hoisted(() => ({
  tutorial: false,
  final: false,
  pending: false,
  navigate: vi.fn(),
}))
vi.mock('@/components/organisms/ChallengeLcaHelp', () => ({
  ChallengeLcaHelp: () => null,
}))
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ invalidate: vi.fn(), navigate: state.navigate }),
  Link: ({ children }: any) => <a>{children}</a>,
}))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) =>
      key
        .replace('experience:', '')
        .split('.')
        .reduce((value: any, part) => value?.[part], en) || key,
  }),
}))
vi.mock('@/components/organisms/ChallengeRouteData', () => ({
  useChallengeRouteData: () => ({
    challengeTitle: 'Challenge',
    country: 'gb',
    outstandingLcaRequests: state.final
      ? [
          {
            id: 'completion:challenge',
            nodeId: 'node',
            context: 'completion',
            createdAt: 'now',
          },
        ]
      : [],
    currentNode: {},
    userChallengeData: {
      userId: 'user',
      habitSlots: state.final
        ? '[{"index":0,"checkInId":"habit-one","manual":false}]'
        : undefined,
      lcaShownForNodes: ['task:one'],
      lcaResponses: [
        {
          id: 'product',
          sourceRequestId: 'task:one',
          waste_type: 'Bread',
          co2: 4,
          amount: 2,
        },
      ],
    },
  }),
}))
vi.mock('@/hooks/useChallengeLcaTasks', () => ({
  useChallengeLcaTasks: () => ({ data: [], isPending: false }),
}))
vi.mock('@/hooks/useLca', () => ({
  useLcaEntriesByChallenge: () => ({
    data: {
      entries: [],
      reports: state.final
        ? [
            {
              id: 'habit-one',
              status: state.pending ? 'UNREPORTED' : 'REPORTED',
              entries: [],
            },
          ]
        : [],
    },
  }),
}))
vi.mock('@/hooks/useHabitSavings', () => ({
  useHabitSavingsContext: () => ({
    data: state.tutorial
      ? { tutorial: true, needsCheckIn: true, report: null }
      : null,
    isPending: false,
    isError: false,
  }),
}))
vi.mock('@/components/organisms/LcaForm', () => ({
  LcaForm: (props: any) => (
    <div
      data-testid="task-editor"
      data-scope={props.reportRequestId}
      data-disabled={String(!!props.disabled)}
    >
      Task product editor
    </div>
  ),
}))
vi.mock('@/components/organisms/HabitChallengeSlots', () => ({
  HabitChallengeSlots: ({ onProgressChange }: any) => {
    React.useEffect(() => {
      onProgressChange?.({
        required: 1,
        completed: 1,
        slots: [
          { report: { status: state.pending ? 'UNREPORTED' : 'REPORTED' } },
        ],
      })
    }, [])
    return <div>Final habit slots</div>
  },
}))
vi.mock('@/components/organisms/TutorialHabitLca', () => ({
  TutorialHabitLca: () => <div>Habit check-in required</div>,
}))
vi.mock('@/components/organisms/HabitSavingsPanel', () => ({
  SavingsRows: () => <div>Saved products</div>,
}))
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))
const task: any = {
  key: 'one',
  title: 'Use leftovers',
  description: 'Tell us how much bread you kept.',
  aliases: ['task:one'],
  status: 'responded',
  completed: true,
  taskCountry: 'gb',
}
function mount(tutorial = false, description = task.description) {
  state.tutorial = tutorial
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <ChallengeLcaDialog
        selection={{
          challengeId: 'challenge',
          requestId: state.final ? 'completion:challenge' : 'task:one',
          task: state.final ? undefined : { ...task, tutorial, description },
        }}
        onClose={() => {}}
      />
    </QueryClientProvider>,
  )
}
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  state.tutorial = false
  state.final = false
  state.pending = false
})
it('reviews and edits a normal task in a dialog while retaining its guidance', () => {
  mount()
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(screen.getByText(task.description)).toBeTruthy()
  expect(screen.queryByTestId('task-editor')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: en.habitSavings.edit }))
  expect(screen.getByTestId('task-editor').getAttribute('data-scope')).toBe(
    'task:one',
  )
  expect(screen.getByText(task.description)).toBeTruthy()
  expect(state.navigate).not.toHaveBeenCalled()
})
it('keeps a tutorial without a check-in in the habit flow rather than creating a separate task report', () => {
  mount(true)
  expect(screen.getByText('Habit check-in required')).toBeTruthy()
  expect(screen.queryByTestId('task-editor')).toBeNull()
})

it('avoids asking about a completed task when a habit has no occurrences or custom guidance', () => {
  mount(true, '')
  expect(screen.getByText('Habit check-in required')).toBeTruthy()
  expect(screen.queryByText(en.taskLca.noInstructions)).toBeNull()
  expect(screen.queryByText(en.unifiedLca.habitGuidance)).toBeNull()
})
it('keeps authored habit guidance available before the first occurrence', () => {
  mount(
    true,
    'Share leftovers with your neighbours and record it in the habit tracker.',
  )
  expect(
    screen.getByText(
      'Share leftovers with your neighbours and record it in the habit tracker.',
    ),
  ).toBeTruthy()
})

it('shows final-review habit slots and blocks finalization while a counted occurrence still needs LCA', () => {
  state.final = true
  state.pending = true
  mount()
  expect(screen.getByText('Final habit slots')).toBeTruthy()
  expect(screen.getByText(en.habitSlots.pendingBeforeFinal)).toBeTruthy()
  expect(screen.getByTestId('task-editor').getAttribute('data-disabled')).toBe(
    'true',
  )
})
it('allows final review after every counted occurrence has an LCA answer', () => {
  state.final = true
  state.pending = false
  mount()
  expect(screen.getByText('Final habit slots')).toBeTruthy()
  expect(screen.queryByText(en.habitSlots.pendingBeforeFinal)).toBeNull()
  expect(screen.getByTestId('task-editor').getAttribute('data-disabled')).toBe(
    'false',
  )
})
