import { Link, useMatches, useRouter } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  ArrowRight,
  Award,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Clock3,
  FileText,
  GraduationCap,
  MapPin,
  Sparkles,
  Trophy,
  Leaf,
  NotebookPen,
  HelpCircle,
  LibraryBig,
  Send,
} from 'lucide-react'

import type { ReactNode } from 'react'
import type {
  PanelAction,
  PanelChallenge,
  PanelRecord,
} from '@/utils/challengePanel'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { BADGE_DEFINITIONS } from '@/constants/badges'
import { useChallengeProgress } from '@/hooks/useChallengeProgress'
import { useChallengePanelData } from '@/hooks/useChallengePanelData'
import { amplifyClient } from '@/utils/amplifyClient'
import { AccountMenu } from '@/components/organisms/AccountMenu'
import { ProfileHabitPreview } from '@/components/organisms/ProfileHabitPreview'
import { formatCo2Savings } from '@/utils/profileDashboard'
import {
  availableChallenges,
  buildChallengePanel,
  dateNumber,
  recommendNextAction,
} from '@/utils/challengePanel'
import FoodIcon from '@/assets/icons/food.svg?react'
import PackagingIcon from '@/assets/icons/packaging.svg?react'
import TextileIcon from '@/assets/icons/textile.svg?react'
import ElectronicsIcon from '@/assets/icons/electronics.svg?react'

interface ProfileDashboardOptions {
  totalCo2?: number
  onOpenCo2: () => void
  beforeProgress: ReactNode
  afterAchievements: ReactNode
  personalActions: PanelAction[]
  personalTasksDone: number
  personalTasksLoading: boolean
  personalTasksError: boolean
  onRetryPersonalTasks: () => void
}

type Translate = (
  key: string,
  fallback: string,
  values?: Record<string, string | number>,
) => string
const categoryDomains = {
  food: 'Food',
  packaging: 'Packaging',
  textile: 'Textile',
  electronics: 'Electronics',
} as const

const badgeCatalog = new Map(
  BADGE_DEFINITIONS.flatMap((family) =>
    family.tiers.map((tier) => [tier.tierCode, tier] as const),
  ),
)
const cardClass = 'rounded-2xl bg-white p-4 shadow-sm md:p-6'
const primaryClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50'
const rowClass =
  'flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-gray-50 disabled:opacity-50'

function CategoryIcon({ category }: { category?: string | null }) {
  const className = 'size-9 shrink-0'
  switch (category?.toLowerCase()) {
    case 'food':
      return <FoodIcon className={className} />
    case 'packaging':
      return <PackagingIcon className={className} />
    case 'textile':
      return <TextileIcon className={className} />
    case 'electronics':
      return <ElectronicsIcon className={className} />
    default:
      return <ClipboardList className="size-8 text-primary" />
  }
}

function Stat({
  icon,
  count,
  label,
  onClick,
  disabled,
}: {
  icon: ReactNode
  count?: number | string
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-w-0 flex-col items-center gap-2 rounded-2xl bg-white px-2 py-3 text-center shadow-sm hover:shadow-md disabled:opacity-60 md:gap-3 md:px-4 md:py-5"
    >
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-primary md:size-11"
      >
        {icon}
      </span>
      <span className="whitespace-nowrap text-lg font-bold leading-none text-black tabular-nums md:text-2xl">
        {count ?? '—'}
      </span>
      <span className="w-full text-xs leading-tight text-gray-600 [overflow-wrap:anywhere] md:text-sm">
        {label}
      </span>
    </button>
  )
}

function ActiveChallenge({
  challenge,
  record,
  tr,
}: {
  challenge: PanelChallenge
  record: PanelRecord
  tr: Translate
}) {
  const { data, isError } = useChallengeProgress({
    challengeId: challenge.id,
    currentNodeId: record.currentNodeId,
  })
  const percentage =
    data && Number.isFinite(data.percentage)
      ? Math.max(0, Math.min(100, Math.round(data.percentage)))
      : undefined
  return (
    <Link
      to="/challenges/$id/dashboard"
      params={{ id: challenge.id }}
      className={rowClass}
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#fffbe4]">
        <CategoryIcon category={challenge.category} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-black">
          {challenge.title}
        </span>
        <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span
            role="progressbar"
            aria-label={challenge.title}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percentage}
            className="block h-2 min-w-16 flex-1 overflow-hidden rounded-full bg-gray-200"
          >
            <span
              className="block h-full rounded-full bg-primary transition-all"
              style={{ width: `${percentage ?? 0}%` }}
            />
          </span>
          <span className="text-xs font-semibold text-primary">
            {percentage === undefined
              ? isError
                ? tr('progressUnavailable', 'Progress unavailable')
                : '—%'
              : `${percentage}%`}
            {' · '}
            {record.waitingForHabitCompletion
              ? tr('waitingForHabit', 'Habit in progress')
              : tr('inProgress', 'In progress')}
          </span>
        </span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-4 shrink-0 text-gray-500"
      />
    </Link>
  )
}

function ActionSummary({
  kind,
  icon,
  title,
  done,
  actions,
  expanded,
  onToggle,
  onOpen,
  busy,
  tr,
}: {
  kind: 'task' | 'quiz' | 'lca' | 'story'
  icon: ReactNode
  title: string
  done?: number
  actions: PanelAction[]
  expanded: boolean
  onToggle: () => void
  onOpen: (action: PanelAction) => void
  busy: boolean
  tr: Translate
}) {
  const { t } = useTranslation('experience')
  return (
    <div className="border-t border-gray-100">
      <button
        type="button"
        className={rowClass}
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={`panel-${kind}`}
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-teal-50 text-primary">
          {icon}
        </span>
        <span className="flex-1">
          <span className="block font-semibold text-black">{title}</span>
          <span className="text-xs text-gray-500">
            {kind === 'lca' || kind === 'story'
              ? tr('pendingCount', '{{count}} pending', {
                  count: actions.length,
                })
              : tr('doneRemaining', '{{done}} done · {{remaining}} remaining', {
                  done: done ?? 0,
                  remaining: actions.length,
                })}
          </span>
        </span>
        <ChevronRight
          aria-hidden="true"
          className={`size-4 text-gray-500 transition-transform ${expanded ? 'rotate-90' : ''}`}
        />
      </button>
      {expanded && (
        <div
          id={`panel-${kind}`}
          className="mb-2 rounded-xl bg-gray-50 px-3 py-1"
        >
          {actions.length === 0 && (
            <p className="py-3 text-sm text-gray-500">
              {tr('nothingPending', 'Nothing pending here.')}
            </p>
          )}
          {actions.map((action) => (
            <button
              type="button"
              key={action.id}
              onClick={() => onOpen(action)}
              disabled={busy}
              className="flex w-full items-center gap-3 border-b border-gray-200 py-3 text-left last:border-0 disabled:opacity-50"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-black">
                  {action.kind === 'story'
                    ? t('story.action')
                    : action.kind === 'lca'
                      ? action.context === 'completion'
                        ? tr('finalLca', 'Final impact reflection')
                        : tr('taskLca', 'Task impact reflection')
                      : action.title}
                </span>
                <span className="block text-xs text-gray-500">
                  {action.challengeTitle}
                </span>
              </span>
              <ArrowRight
                aria-hidden="true"
                className="size-4 shrink-0 text-primary"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function ProgressDashboard({
  profile,
}: {
  profile?: ProfileDashboardOptions
}) {
  const { t, i18n } = useTranslation([
    'challenges',
    'profile',
    'common',
    'experience',
  ])
  const tr: Translate = (key, fallback, values = {}) =>
    t(`challenges:panel.${key}`, { defaultValue: fallback, ...values })
  const matches = useMatches()
  const { userId, userCountry } = matches[0].context
  const country = userCountry || ''
  const router = useRouter()
  const query = useChallengePanelData(userId, country)
  const [list, setList] = useState<'completed' | 'new' | null>(null)
  const [activeOpen, setActiveOpen] = useState(false)
  const [expanded, setExpanded] = useState<
    'task' | 'quiz' | 'lca' | 'story' | null
  >(null)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const panel = useMemo(
    () => (query.data ? buildChallengePanel(query.data) : undefined),
    [query.data],
  )
  const newChallenges = useMemo(
    () => (query.data ? availableChallenges(query.data, now) : []),
    [query.data, now],
  )
  const challenges = new Map(
    query.data?.challenges.map((challenge) => [challenge.id, challenge]) || [],
  )
  const actions = [
    ...(panel?.actions || []),
    ...(profile?.personalActions || []),
  ]
  const taskActions = actions.filter(
    (action) => action.kind === 'task' || action.kind === 'personal-task',
  )
  const quizActions =
    panel?.actions.filter((action) => action.kind === 'quiz') || []
  const lcaActions =
    panel?.actions.filter((action) => action.kind === 'lca') || []
  const storyActions =
    panel?.actions.filter((action) => action.kind === 'story') || []
  const recommended = recommendNextAction(actions, now)
  const fallbackRecord = panel?.active.find((record) =>
    challenges.has(record.challengeId),
  )
  const next: PanelAction | undefined =
    recommended ||
    (fallbackRecord
      ? {
          id: `continue:${fallbackRecord.challengeId}`,
          kind: 'continue',
          challengeId: fallbackRecord.challengeId,
          challengeTitle:
            challenges.get(fallbackRecord.challengeId)?.title || '',
          title: '',
          createdAt: fallbackRecord.startedAt || '',
        }
      : undefined)

  async function openAction(action: PanelAction) {
    if (busy) return
    setBusy(true)
    try {
      if (action.kind === 'personal-task' && action.personalTaskId) {
        await router.navigate({
          to: '/profile/task/$id',
          params: { id: action.personalTaskId },
        })
        return
      }
      const id = action.challengeId
      if (action.kind === 'story') {
        window.dispatchEvent(
          new CustomEvent('openStoryPost', { detail: { challengeId: id } }),
        )
      } else if (action.kind === 'lca') {
        await router.navigate({
          to: '/challenges/$id/lca',
          params: { id },
          search: {
            context: action.context || 'task',
            lcaRequestId: action.lcaRequestId,
          },
        })
      } else if (action.kind === 'task' && !action.current && action.code) {
        await router.navigate({
          to: '/challenges/$id/dashboard/tasks/$code',
          params: { id, code: action.code },
        })
      } else if (
        action.kind === 'quiz' &&
        !action.current &&
        action.nodeId &&
        action.canRetake
      ) {
        // Use the same server action as the existing quiz "Retake" button.
        const result = await amplifyClient.mutations.progressChallenge({
          challengeId: id,
          country,
          actionType: 'JUMP_TO_NODE',
          actionData: JSON.stringify({ nodeId: action.nodeId }),
        })
        if (result.errors?.length || !result.data?.success)
          throw new Error(
            result.data?.error ||
              result.errors?.[0]?.message ||
              'Unable to open quiz',
          )
        await router.invalidate()
        await router.navigate({
          to: '/challenges/$id/nodes/quiz',
          params: { id },
        })
      } else if (action.kind === 'quiz' && !action.current && action.code) {
        await router.navigate({
          to: '/challenges/$id/dashboard/quizzes/$code',
          params: { id, code: action.code },
        })
      } else {
        // The existing challenge loader chooses the saved current node and pending screens.
        await router.navigate({
          to: '/challenges/$id/nodes/start',
          params: { id },
        })
      }
    } catch (error) {
      console.error('Unable to open challenge action:', error)
      toast.error(
        tr('openFailed', 'Could not open this activity. Please try again.'),
      )
      void query.refetch()
    } finally {
      setBusy(false)
    }
  }

  async function startChallenge(challenge: PanelChallenge) {
    if (
      busy ||
      !query.data ||
      !availableChallenges(query.data).some((item) => item.id === challenge.id)
    )
      return
    setBusy(true)
    try {
      const result = await amplifyClient.mutations.startChallenge({
        challengeId: challenge.id,
        country,
      })
      if (result.errors?.length || !result.data?.success)
        throw new Error(result.data?.error || 'Unable to start challenge')
      await router.navigate({
        to: '/challenges/$id/nodes/start',
        params: { id: challenge.id },
      })
    } catch (error) {
      console.error('Unable to start challenge:', error)
      toast.error(
        tr('startFailed', 'Could not start this challenge. Please try again.'),
      )
      void query.refetch()
    } finally {
      setBusy(false)
    }
  }

  const isInitialLoading = !query.data && query.isPending && !!country
  return (
    <div className="relative min-h-full shrink-0 bg-gradient-to-b from-[#fffde8] via-[#f6faed] to-[#f4f9f7] px-3 pb-32 max-md:pb-[calc(8rem+env(safe-area-inset-bottom,0px))] pt-6 text-gray-900 md:px-8 md:pb-12 md:pt-10">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <header className="relative mb-1 min-h-12 px-14 text-center">
          <div className="absolute right-0 top-0">
            <AccountMenu />
          </div>
          <h1 className="text-2xl font-bold text-black md:text-3xl">
            {tr('title', 'Your progress')}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {tr('subtitle', 'See what you’ve achieved and what comes next')}
          </p>
        </header>

        {!country && (
          <p role="alert" className={cardClass}>
            {tr(
              'noCountry',
              'Please select your country in your profile to see available challenges.',
            )}
          </p>
        )}
        {query.isError && (
          <div role="alert" className={`${cardClass} border border-amber-200`}>
            <p>
              {tr(
                'loadFailed',
                'Could not refresh your progress. Please try again.',
              )}
            </p>
            <button
              type="button"
              className="mt-2 font-semibold text-primary"
              onClick={() => void query.refetch()}
            >
              {tr('retry', 'Try again')}
            </button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 md:gap-3">
          <Stat
            icon={<Trophy className="size-5" />}
            count={panel?.completed.length}
            label={tr('completedChallenges', 'Completed challenges')}
            onClick={() => setList('completed')}
            disabled={!panel}
          />
          <Stat
            icon={<Sparkles className="size-5" />}
            count={panel ? newChallenges.length : undefined}
            label={tr('newChallenges', 'New challenges')}
            onClick={() => setList('new')}
            disabled={!panel}
          />
          {profile ? (
            <Stat
              icon={<Leaf className="size-5" />}
              count={
                profile.totalCo2 === undefined
                  ? undefined
                  : formatCo2Savings(profile.totalCo2, i18n.resolvedLanguage)
              }
              label={tr('co2Saved', 'CO₂ saved')}
              onClick={profile.onOpenCo2}
              disabled={profile.totalCo2 === undefined}
            />
          ) : (
            <Stat
              icon={<Award className="size-5" />}
              count={panel?.badges.length}
              label={tr('badgesEarned', 'Badges earned')}
              onClick={() => void router.navigate({ to: '/profile/badges' })}
            />
          )}
        </div>

        {profile?.beforeProgress}

        <section
          className={cardClass}
          aria-labelledby="challenge-progress-heading"
        >
          <h2
            id="challenge-progress-heading"
            className="mb-2 text-lg font-bold text-black"
          >
            {tr('challengeProgress', 'Challenge progress')}
          </h2>
          {isInitialLoading && (
            <p role="status" className="py-4 text-sm text-gray-500">
              {tr('loading', 'Loading your progress…')}
            </p>
          )}
          {panel && panel.active.length === 0 && (
            <div className="py-4 text-sm text-gray-500">
              <p>{tr('noActive', 'No challenges in progress yet.')}</p>
              <button
                type="button"
                onClick={() => setList('new')}
                className="mt-2 font-semibold text-primary"
              >
                {tr('browseNew', 'Explore new challenges')} →
              </button>
            </div>
          )}
          {panel && panel.active.length > 0 && (
            <div className="mb-2">
              <button
                type="button"
                className={rowClass}
                aria-expanded={activeOpen}
                aria-controls="profile-active-challenges"
                onClick={() => setActiveOpen((open) => !open)}
              >
                <span className="flex-1 text-sm font-semibold">
                  {tr('activeChallenges', 'Active challenges')} (
                  {panel.active.length})
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={`size-4 transition-transform ${activeOpen ? 'rotate-180' : ''}`}
                />
              </button>
              <div id="profile-active-challenges" hidden={!activeOpen}>
                {activeOpen &&
                  panel.active.map((record) => {
                    const challenge = challenges.get(record.challengeId)
                    return challenge ? (
                      <ActiveChallenge
                        key={record.challengeId}
                        challenge={challenge}
                        record={record}
                        tr={tr}
                      />
                    ) : null
                  })}
              </div>
            </div>
          )}
          {panel && (
            <>
              <ActionSummary
                kind="task"
                icon={<ClipboardList className="size-5" />}
                title={tr('tasks', 'Tasks')}
                done={panel.tasksDone + (profile?.personalTasksDone || 0)}
                actions={taskActions}
                expanded={expanded === 'task'}
                onToggle={() =>
                  setExpanded(expanded === 'task' ? null : 'task')
                }
                onOpen={openAction}
                busy={busy}
                tr={tr}
              />
              {profile?.personalTasksLoading && (
                <p role="status" className="px-2 pb-2 text-xs text-gray-500">
                  {tr('loadingPersonalTasks', 'Loading personal tasks…')}
                </p>
              )}
              {profile?.personalTasksError && (
                <button
                  type="button"
                  onClick={profile.onRetryPersonalTasks}
                  className="px-2 pb-2 text-left text-xs text-amber-700"
                >
                  {tr(
                    'personalTasksFailed',
                    'Personal tasks could not be loaded. Tap to retry.',
                  )}
                </button>
              )}
              {profile && (
                <Link
                  to="/profile/my-tasks"
                  className="mb-2 block px-2 text-xs font-semibold text-primary"
                >
                  {tr('managePersonalTasks', 'View all personal tasks')} →
                </Link>
              )}
              <ActionSummary
                kind="quiz"
                icon={<GraduationCap className="size-5" />}
                title={tr('quizzes', 'Quizzes')}
                done={panel.quizzesDone}
                actions={quizActions}
                expanded={expanded === 'quiz'}
                onToggle={() =>
                  setExpanded(expanded === 'quiz' ? null : 'quiz')
                }
                onOpen={openAction}
                busy={busy}
                tr={tr}
              />
              <ActionSummary
                kind="lca"
                icon={<FileText className="size-5" />}
                title={tr('lcaResponses', 'LCA responses')}
                actions={lcaActions}
                expanded={expanded === 'lca'}
                onToggle={() => setExpanded(expanded === 'lca' ? null : 'lca')}
                onOpen={openAction}
                busy={busy}
                tr={tr}
              />
              {expanded === 'lca' && <div className="space-y-2 rounded-xl bg-gray-50 p-3">
                {(query.data?.records || []).map(record => <Link key={record.challengeId} to="/challenges/$id/dashboard/impact" params={{ id: record.challengeId }} className="block py-2 text-sm text-primary underline">{challenges.get(record.challengeId)?.title || record.challengeId} · {t('experience:lcaFollowup.overview')}</Link>)}
              </div>}
              {storyActions.length > 0 && (
                <ActionSummary
                  kind="story"
                  icon={<Send className="size-5" />}
                  title={t('experience:story.title')}
                  actions={storyActions}
                  expanded={expanded === 'story'}
                  onToggle={() =>
                    setExpanded(expanded === 'story' ? null : 'story')
                  }
                  onOpen={openAction}
                  busy={busy}
                  tr={tr}
                />
              )}
              {next ? (
                <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-[#fff8df] p-3">
                  <CircleAlert
                    aria-hidden="true"
                    className="size-5 shrink-0 text-amber-500"
                  />
                  <span className="min-w-0 flex-1 text-sm">
                    <strong>{tr('nextStep', 'Next step')}: </strong>
                    {next.kind === 'story'
                      ? t('experience:story.action')
                      : next.kind === 'lca'
                        ? tr('answerLca', 'Record your impact')
                        : next.kind === 'continue'
                          ? tr('continueChallenge', 'Continue your challenge')
                          : next.title}
                    <span className="mt-0.5 block text-xs text-gray-600">
                      {next.challengeTitle}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={primaryClass}
                    disabled={busy}
                    onClick={() => void openAction(next)}
                  >
                    {tr('continue', 'Continue')}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </button>
                </div>
              ) : (
                <p className="mt-2 rounded-xl bg-teal-50 p-3 text-sm text-primary">
                  {tr(
                    'allCaughtUp',
                    'You’re all caught up. Explore a new challenge when you’re ready.',
                  )}
                </p>
              )}
            </>
          )}
        </section>

        <ProfileHabitPreview userId={userId} country={country} />

        <section className={cardClass} aria-labelledby="achievements-heading">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="achievements-heading"
              className="text-lg font-bold text-black"
            >
              {tr('yourAchievements', 'Your achievements')}
            </h2>
            <Link
              to="/profile/badges"
              className="flex items-center gap-1 text-xs font-semibold text-primary"
            >
              {tr('viewAllBadges', 'View all badges')}
              <ArrowRight aria-hidden="true" className="size-3" />
            </Link>
          </div>
          {panel && panel.badges.length === 0 && (
            <p className="mt-4 text-sm text-gray-500">
              {tr('noBadges', 'Your earned badges will appear here.')}
            </p>
          )}
          <div className="mt-4 grid grid-cols-3 gap-3">
            {panel?.badges.slice(0, 3).map((badge) => {
              const tier = badgeCatalog.get(badge.badgeCode)
              const name = tier
                ? t(`profile:${tier.tierName}`)
                : badge.badgeCode
              return (
                <Link
                  key={badge.badgeCode}
                  to="/profile/badges"
                  className="flex min-w-0 flex-col items-center gap-2 text-center"
                >
                  {tier?.image ? (
                    <img
                      src={tier.image}
                      alt=""
                      loading="lazy"
                      className="size-16 rounded-full object-contain md:size-20"
                    />
                  ) : (
                    <span className="flex size-16 items-center justify-center rounded-full bg-teal-50">
                      <Award className="size-9 text-primary" />
                    </span>
                  )}
                  <span className="text-xs leading-snug text-gray-700">
                    {name}
                  </span>
                </Link>
              )
            })}
          </div>
        </section>

        {profile?.afterAchievements}

        <section className={cardClass} aria-labelledby="explore-heading">
          <h2
            id="explore-heading"
            className="mb-3 text-lg font-bold text-black"
          >
            {tr('keepExploring', 'Keep exploring')}
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Link
              to="/resources/ile"
              className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm font-medium"
            >
              <BookOpen className="size-6 shrink-0 text-primary" />
              <span className="flex-1">
                {tr('interactiveLearning', 'Interactive learning')}
              </span>
              <ChevronRight className="size-4 text-gray-500" />
            </Link>
            <Link
              to="/resources/map"
              className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm font-medium"
            >
              <MapPin className="size-6 shrink-0 text-primary" />
              <span className="flex-1">
                {tr('circularMap', 'Circular map')}
              </span>
              <ChevronRight className="size-4 text-gray-500" />
            </Link>
            {profile && (
              <>
                <Link
                  to="/resources/utilities"
                  className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm font-medium"
                >
                  <NotebookPen className="size-6 shrink-0 text-primary" />
                  <span className="flex-1">{tr('notes', 'Notes')}</span>
                  <ChevronRight className="size-4 text-gray-500" />
                </Link>
                <Link
                  to="/resources/learning"
                  className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm font-medium"
                >
                  <LibraryBig className="size-6 shrink-0 text-primary" />
                  <span className="flex-1">
                    {tr('learningMaterials', 'Learning materials')}
                  </span>
                  <ChevronRight className="size-4 text-gray-500" />
                </Link>
                <Link
                  to="/resources/habits"
                  className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm font-medium"
                >
                  <Clock3 className="size-6 shrink-0 text-primary" />
                  <span className="flex-1">
                    {tr('habitTracker', 'Habit tracker')}
                  </span>
                  <ChevronRight className="size-4 text-gray-500" />
                </Link>
                <Link
                  to="/resources/faq"
                  className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm font-medium"
                >
                  <HelpCircle className="size-6 shrink-0 text-primary" />
                  <span className="flex-1">
                    {tr('helpInfo', 'Help and information')}
                  </span>
                  <ChevronRight className="size-4 text-gray-500" />
                </Link>
              </>
            )}
          </div>
        </section>
      </div>

      <Dialog
        open={list !== null}
        onOpenChange={(open) => {
          if (!open) setList(null)
        }}
      >
        <DialogContent className="flex max-h-[85dvh] flex-col gap-4 overflow-y-auto p-5 sm:max-w-lg">
          <DialogTitle>
            {list === 'completed'
              ? tr('completedChallenges', 'Completed challenges')
              : tr('newChallenges', 'New challenges')}
          </DialogTitle>
          {list === 'completed' && (
            <div>
              {panel?.completed.length === 0 && (
                <p className="text-sm text-gray-500">
                  {tr(
                    'noCompleted',
                    'Your completed challenges will appear here.',
                  )}
                </p>
              )}
              {panel?.completed.map((record) => {
                const challenge = challenges.get(record.challengeId)
                return challenge ? (
                  <Link
                    key={record.challengeId}
                    to="/challenges/$id/dashboard"
                    params={{ id: record.challengeId }}
                    onClick={() => setList(null)}
                    className={rowClass}
                  >
                    <CategoryIcon category={challenge.category} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        {challenge.title}
                      </span>
                      <span className="text-xs text-gray-500">
                        {dateNumber(record.completedAt)
                          ? new Intl.DateTimeFormat(undefined, {
                              dateStyle: 'medium',
                            }).format(new Date(record.completedAt!))
                          : ''}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-gray-500" />
                  </Link>
                ) : (
                  <p
                    key={record.challengeId}
                    className="py-2 text-sm text-gray-500"
                  >
                    {tr(
                      'unavailableChallenge',
                      'This challenge is no longer available.',
                    )}
                  </p>
                )
              })}
            </div>
          )}
          {list === 'new' && (
            <div>
              {newChallenges.length === 0 && (
                <p className="text-sm text-gray-500">
                  {tr(
                    'noNew',
                    'No new challenges are available right now. Check back soon.',
                  )}
                </p>
              )}
              {newChallenges.map((challenge) => (
                <div
                  key={challenge.id}
                  className="flex items-center gap-3 border-b border-gray-100 py-4 last:border-0"
                >
                  <CategoryIcon category={challenge.category} />
                  <span className="min-w-0 flex-1 font-semibold">
                    {challenge.title}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void startChallenge(challenge)}
                    className={primaryClass}
                  >
                    {tr('start', 'Start')}
                    <ArrowRight className="size-4" />
                  </button>
                </div>
              ))}
              <p className="mb-2 mt-5 text-sm font-semibold">
                {tr('browseCategories', 'Browse by category')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['food', 'packaging', 'textile', 'electronics'] as const).map(
                  (category) => (
                    <Link
                      key={category}
                      to="/challenges"
                      search={{ category: categoryDomains[category] }}
                      onClick={() => setList(null)}
                      className="flex items-center gap-2 rounded-xl border border-gray-100 p-3 text-sm"
                    >
                      <CategoryIcon category={category} />
                      <span>
                        {tr(
                          category,
                          category[0].toUpperCase() + category.slice(1),
                        )}
                      </span>
                    </Link>
                  ),
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
