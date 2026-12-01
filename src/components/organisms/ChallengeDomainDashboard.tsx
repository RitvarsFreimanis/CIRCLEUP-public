import { Link, useMatches, useRouter, useSearch } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  Archive,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Clock3,
  Send,
  FileText,
  GraduationCap,
  MapPin,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type {
  PanelAction,
  PanelChallenge,
  PanelInput,
  PanelRecord,
} from '@/utils/challengePanel'
import type {
  ChallengeDomain,
  ChallengeGroupTask,
} from '@/utils/challengeDomain'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { ChallengeResetButton } from '@/components/organisms/ChallengeResetButton'
import { AccountMenu } from '@/components/organisms/AccountMenu'
import { useChallengePanelData } from '@/hooks/useChallengePanelData'
import { useChallengeDomainGroupTasks } from '@/hooks/useChallengeDomainGroupTasks'
import { useChallengeProgress } from '@/hooks/useChallengeProgress'
import { useImages } from '@/hooks/useImages'
import { amplifyClient } from '@/utils/amplifyClient'
import {
  availableChallenges,
  buildChallengePanel,
  contentKey,
  dateNumber,
  objectValue,
  parseArray,
} from '@/utils/challengePanel'
import {
  challengeIntro,
  challengeSummary,
  matchesDomain,
} from '@/utils/challengeDomain'
import FoodIcon from '@/assets/icons/food.svg?react'
import PackagingIcon from '@/assets/icons/packaging.svg?react'
import TextileIcon from '@/assets/icons/textile.svg?react'
import ElectronicsIcon from '@/assets/icons/electronics.svg?react'

type Translate = (
  key: string,
  fallback: string,
  values?: Record<string, string | number>,
) => string
const categories: ChallengeDomain[] = [
  'all',
  'Food',
  'Packaging',
  'Textile',
  'Electronics',
]
const cardClass = 'rounded-3xl bg-white p-4 shadow-sm md:p-6'
const primary =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50'
const outline =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl border border-primary px-4 py-3 text-sm font-semibold text-primary hover:bg-teal-50 disabled:opacity-50'

function DomainIcon({ category }: { category?: string | null }) {
  const className = 'size-12 md:size-16'
  switch (category) {
    case 'Food':
      return <FoodIcon className={className} />
    case 'Packaging':
      return <PackagingIcon className={className} />
    case 'Textile':
      return <TextileIcon className={className} />
    case 'Electronics':
      return <ElectronicsIcon className={className} />
    default:
      return <ClipboardList className={`${className} text-primary`} />
  }
}

function SummaryRow({
  icon,
  title,
  detail,
  pending,
  done,
  expanded,
  onClick,
  busy,
}: {
  icon: ReactNode
  title: string
  detail: string
  pending?: boolean
  done?: boolean
  expanded?: boolean
  onClick: () => void
  busy: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-expanded={expanded}
      className={`flex w-full items-center gap-3 border-t border-gray-100 py-4 text-left disabled:opacity-50 ${pending ? 'bg-amber-50/60' : ''}`}
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-teal-50 text-primary">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-black md:text-base">
          {title}
        </span>
        <span className="block text-xs text-gray-500 md:text-sm">{detail}</span>
      </span>
      {pending && (
        <CircleAlert
          aria-hidden="true"
          className="size-6 shrink-0 fill-amber-400 text-white"
        />
      )}
      {done && !pending && (
        <CheckCircle2
          aria-hidden="true"
          className="size-6 shrink-0 fill-emerald-400 text-white"
        />
      )}
      <ChevronRight
        aria-hidden="true"
        className={`size-4 shrink-0 text-gray-500 ${expanded ? 'rotate-90' : ''}`}
      />
    </button>
  )
}

function ChallengeCard({
  input,
  challenge,
  record,
  groupTasks,
  groupStatusIncomplete,
  busy,
  onOpen,
  tr,
}: {
  input: PanelInput
  challenge: PanelChallenge
  record: PanelRecord
  groupTasks: ChallengeGroupTask[]
  groupStatusIncomplete: boolean
  busy: boolean
  onOpen: (action: PanelAction) => void
  tr: Translate
}) {
  const { t } = useTranslation('experience')
  const [expanded, setExpanded] = useState<'tasks' | 'quiz' | 'lca' | null>(
    null,
  )
  const { data: progress, isError } = useChallengeProgress({
    challengeId: challenge.id,
    currentNodeId: record.currentNodeId,
  })
  const summary = challengeSummary(input, record, groupTasks)
  const completed = record.active === false && !!record.completedAt
  const percentage = completed
    ? 100
    : progress && Number.isFinite(progress.percentage)
      ? Math.max(0, Math.min(100, Math.round(progress.percentage)))
      : undefined
  const lca = [...summary.lcaActions].sort(
    (a, b) => dateNumber(a.createdAt) - dateNumber(b.createdAt),
  )
  const list =
    expanded === 'tasks'
      ? summary.taskActions
      : expanded === 'quiz'
        ? summary.quizActions
        : lca
  const activity = (kind: 'task' | 'quiz' | 'lca') => {
    const values =
      kind === 'task'
        ? summary.taskActions
        : kind === 'quiz'
          ? summary.quizActions
          : lca
    if (kind === 'lca' && values.length === 1) {
      onOpen(values[0])
      return
    }
    const target = kind === 'task' ? 'tasks' : kind
    setExpanded(expanded === target ? null : target)
  }
  return (
    <article className={cardClass}>
      <div className="mb-3 flex flex-wrap justify-end gap-2">
        <ChallengeResetButton challengeId={challenge.id} />
        <Link
          to="/challenges/group/$ownerId/$challengeId"
          params={{ ownerId: input.userId, challengeId: challenge.id }}
          className="rounded-full border px-3 py-1.5 text-xs font-semibold text-primary"
        >
          {tr('community', 'Community')} →
        </Link>
      </div>
      <div className="mb-5 flex items-start gap-4">
        <span className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-[#fffddd] md:size-24">
          <DomainIcon category={challenge.category} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold leading-tight text-black md:text-xl">
            {challenge.title}
          </h2>
          <p className="mt-1 line-clamp-2 text-xs text-gray-500 md:text-sm">
            {challengeIntro(challenge) ||
              tr(challenge.category || 'all', challenge.category || '')}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span
              role="progressbar"
              aria-label={challenge.title}
              aria-valuenow={percentage}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2.5 min-w-16 flex-1 overflow-hidden rounded-full bg-gray-200"
            >
              <span
                className="block h-full rounded-full bg-primary transition-all"
                style={{ width: `${percentage ?? 0}%` }}
              />
            </span>
            <span className="text-xs font-semibold text-primary">
              {completed
                ? tr('completed', 'Completed')
                : tr('inProgress', 'In progress')}
              {percentage === undefined
                ? isError
                  ? ''
                  : ' · —%'
                : ` · ${percentage}%`}
            </span>
          </div>
        </div>
      </div>

      {!completed && (
        <>
          <SummaryRow
            icon={<ClipboardList className="size-6" />}
            title={tr('tasks', 'Tasks')}
            detail={
              groupStatusIncomplete
                ? tr('groupStatusPending', 'Checking group tasks…')
                : tr('doneTodo', '{{done}} done · {{todo}} to do', {
                  done: summary.tasksDone,
                  todo: summary.taskActions.length,
                })
            }
            done={
              !groupStatusIncomplete &&
              summary.tasksDone > 0 &&
              summary.taskActions.length === 0
            }
            expanded={expanded === 'tasks'}
            onClick={() => activity('task')}
            busy={busy}
          />
          <SummaryRow
            icon={<GraduationCap className="size-6" />}
            title={tr('quiz', 'Quiz')}
            detail={
              summary.quizActions.length
                ? tr('toDo', '{{count}} to do', {
                  count: summary.quizActions.length,
                })
                : summary.quizzesDone
                  ? tr('completed', 'Completed')
                  : tr('noQuizPending', 'No quiz pending')
            }
            done={summary.quizzesDone > 0 && summary.quizActions.length === 0}
            expanded={expanded === 'quiz'}
            onClick={() => activity('quiz')}
            busy={busy}
          />
        </>
      )}
      <SummaryRow
        icon={<FileText className="size-6" />}
        title={tr('lcaQuestions', 'LCA questions')}
        detail={
          lca.length
            ? tr('responseNeededCount', 'Response needed · {{count}} pending', {
              count: lca.length,
            })
            : tr('noLcaPending', 'No response pending')
        }
        pending={lca.length > 0}
        done={lca.length === 0}
        expanded={lca.length > 1 ? expanded === 'lca' : undefined}
        onClick={() => activity('lca')}
        busy={busy}
      />

      {/*  <Link to="/challenges/$id/dashboard/impact" params={{ id: record.challengeId }} className="my-3 block text-sm font-semibold text-primary underline">{t('experience:lcaFollowup.overview')}</Link> */}
      {completed && summary.storyActions.length > 0 && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onOpen(summary.storyActions[0])}
          className="mb-3 flex w-full items-center gap-3 rounded-xl bg-amber-50 p-4 text-left"
        >
          <Send className="size-5 text-primary" />
          <span className="flex-1 text-sm font-semibold">
            {t('story.action')}
          </span>
          <ArrowRight className="size-4" />
        </button>
      )}
      {expanded === 'tasks' && summary.completedGroupTasks.map(task => <Link key={`done:${task.assignmentId}`} to={task.personalTaskId ? '/profile/task/$id' : '/challenges/$id/dashboard/tasks/$code'} params={task.personalTaskId ? { id: task.personalTaskId } : { id: record.challengeId, code: task.taskCode || '' }} className="my-2 flex items-center justify-between rounded-xl bg-gray-50 p-3 text-sm text-gray-600"><span>{task.title}</span><span>{t('common:completed')}</span></Link>)}
      {expanded === 'tasks' && <Link to="/challenges/$id/dashboard/tasks" params={{ id: record.challengeId }} className="my-3 block text-sm text-primary underline">{t('experience:lcaFollowup.allTasks')}</Link>}
      {expanded && (
        <div className="mb-4 rounded-xl bg-gray-50 p-3">
          {list.length === 0 && (
            <p className="py-2 text-sm text-gray-500">
              {tr('nothingPending', 'Nothing pending here.')}
            </p>
          )}
          {list.map((action) => (
            <button
              key={action.id}
              type="button"
              disabled={busy}
              onClick={() => onOpen(action)}
              className="flex w-full items-center gap-2 border-b border-gray-200 py-3 text-left last:border-0 disabled:opacity-50"
            >
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-medium text-black">
                  {action.kind === 'lca'
                    ? action.context === 'completion'
                      ? tr('finalReflection', 'Final impact reflection')
                      : tr('taskReflection', 'Task impact reflection')
                    : action.title}
                </span>
                {action.id.startsWith('group:') && (
                  <span className="text-xs text-gray-500">
                    {tr('groupTask', 'Group task assigned to you')}
                  </span>
                )}
              </span>
              <ArrowRight className="size-4 shrink-0 text-primary" />
            </button>
          ))}
          {expanded === 'tasks' && (
            <Link
              to="/challenges/$id/dashboard/tasks"
              params={{ id: challenge.id }}
              className="mt-2 block text-xs font-semibold text-primary"
            >
              {tr('viewTasks', 'View challenge tasks')} →
            </Link>
          )}
          {expanded === 'quiz' && (
            <Link
              to="/challenges/$id/dashboard/quizzes"
              params={{ id: challenge.id }}
              className="mt-2 block text-xs font-semibold text-primary"
            >
              {tr('viewQuizzes', 'View quiz results')} →
            </Link>
          )}
          {expanded === 'lca' && list.length === 0 && (
            <Link
              to="/challenges/$id/dashboard/impact"
              params={{ id: challenge.id }}
              className="mt-2 block text-xs font-semibold text-primary"
            >
              {tr('viewImpact', 'View your impact')} →
            </Link>
          )}
        </div>
      )}
      {completed && lca.length ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => onOpen(lca[0])}
          className={`${primary} mt-3`}
        >
          {tr('fillLca', 'Fill in LCA')}
          <ArrowRight className="size-4" />
        </button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            onOpen({
              id: `continue:${challenge.id}`,
              kind: 'continue',
              challengeId: challenge.id,
              challengeTitle: challenge.title,
              title: '',
              createdAt: record.startedAt || '',
            })
          }
          className={`${primary} mt-3`}
        >
          {tr('continueChallenge', 'Continue challenge')}
          <ArrowRight className="size-4" />
        </button>
      )}
    </article>
  )
}

export function ChallengeDomainDashboard() {
  const { t } = useTranslation(['challenges', 'common', 'experience'])
  const tr: Translate = (key, fallback, values = {}) =>
    t(`challenges:domainDashboard.${key}`, {
      defaultValue: fallback,
      ...values,
    })
  const matches = useMatches()
  const { userId, userCountry } = matches[0].context
  const country = userCountry || ''
  const router = useRouter()
  const query = useChallengePanelData(userId, country)
  const { category } = useSearch({ from: '/_authed/challenges' })
  const domain: ChallengeDomain = category ?? 'all'
  const setDomain = (nextDomain: ChallengeDomain) => {
    void router.navigate({
      to: '/challenges',
      search: (previous) => ({
        ...previous,
        category: nextDomain === 'all' ? undefined : nextDomain,
      }),
      replace: true,
      resetScroll: false,
    })
  }
  const [busy, setBusy] = useState(false)
  const [completedOpen, setCompletedOpen] = useState(false)
  const [preview, setPreview] = useState<PanelChallenge | null>(null)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const panel = useMemo(
    () => (query.data ? buildChallengePanel(query.data) : undefined),
    [query.data],
  )
  const challengeMap = new Map(
    query.data?.challenges.map((challenge) => [challenge.id, challenge]) || [],
  )
  const activeIds = panel?.active.map((record) => record.challengeId) || []
  const groupTasks = useChallengeDomainGroupTasks(userId, (query.data?.records || []).map(record => record.challengeId), country)
  const inDomain = (record: PanelRecord) => {
    const challenge = challengeMap.get(record.challengeId)
    return !!challenge && matchesDomain(challenge, domain)
  }
  const active = panel?.active.filter(inDomain) || []
  const completed = panel?.completed.filter(inDomain) || []
  const completedWithActions = completed.filter((record) =>
    panel?.actions.some(
      (action) =>
        action.challengeId === record.challengeId &&
        (action.kind === 'lca' || action.kind === 'story'),
    ),
  )
  const available = query.data
    ? availableChallenges(query.data, now).filter((challenge) =>
      matchesDomain(challenge, domain),
    )
    : []
  const metadata = useQuery({
    queryKey: ['challenge-domain-preview', preview?.id],
    enabled: !!preview,
    queryFn: async () => {
      if (!preview) return null
      const result = await amplifyClient.models.Challenge.get({
        id: preview.id,
      })
      if (result.errors?.length) throw new Error(result.errors[0].message)
      return result.data
    },
  })
  const narrative = parseArray(metadata.data?.narrativeStages)
    .map(objectValue)
    .find((stage) => stage && stage.stage === 0)
  const { data: previewImages } = useImages({
    params: {
      resourceType: 'content',
      resourceId: `Challenge/${preview?.id || ''}/${country}`,
      fileName:
        typeof narrative?.imageName === 'string' ? narrative.imageName : '',
    },
    enabled:
      !!preview &&
      typeof narrative?.imageName === 'string' &&
      !!narrative.imageName,
  })

  async function openAction(action: PanelAction) {
    if (busy) return
    setBusy(true)
    try {
      const id = action.challengeId
      if (action.kind === 'story') {
        window.dispatchEvent(
          new CustomEvent('openStoryPost', { detail: { challengeId: id } }),
        )
      } else if (action.kind === 'personal-task' && action.personalTaskId) {
        await router.navigate({
          to: '/profile/task/$id',
          params: { id: action.personalTaskId },
        })
      } else if (action.kind === 'lca') {
        await router.navigate({
          to: '/challenges/$id/lca',
          params: { id },
          search: {
            context: action.context || 'task',
            lcaRequestId: action.lcaRequestId,
          },
        })
      } else if (
        action.kind === 'task' &&
        action.code &&
        query.data?.tutorialTaskKeys?.includes(contentKey(action.code, country))
      ) {
        await router.navigate({
          to: '/challenges/$id/dashboard/tutorial',
          params: { id },
        })
      } else if (action.kind === 'task' && !action.current && action.code) {
        await router.navigate({
          to: '/challenges/$id/dashboard/tasks/$code',
          params: { id, code: action.code },
        })
      } else if (
        action.kind === 'quiz' &&
        !action.current &&
        action.canRetake &&
        action.nodeId
      ) {
        const result = await amplifyClient.mutations.progressChallenge({
          challengeId: id,
          country,
          actionType: 'JUMP_TO_NODE',
          actionData: JSON.stringify({ nodeId: action.nodeId }),
        })
        if (result.errors?.length || !result.data?.success)
          throw new Error(result.data?.error || 'Could not open quiz')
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
        await router.navigate({
          to: '/challenges/$id/nodes/start',
          params: { id },
        })
      }
    } catch (error) {
      console.error('Could not open challenge activity:', error)
      toast.error(
        tr('openFailed', 'Could not open this activity. Please try again.'),
      )
      void query.refetch()
    } finally {
      setBusy(false)
    }
  }

  async function startChallenge() {
    if (!preview || busy || !query.data) return
    if (
      !availableChallenges(query.data).some(
        (challenge) => challenge.id === preview.id,
      )
    ) {
      setPreview(null)
      void query.refetch()
      return
    }
    setBusy(true)
    try {
      const result = await amplifyClient.mutations.startChallenge({
        challengeId: preview.id,
        country,
      })
      if (result.errors?.length || !result.data?.success)
        throw new Error(result.data?.error || 'Could not start challenge')
      await router.navigate({
        to: '/challenges/$id/nodes/start',
        params: { id: preview.id },
      })
    } catch (error) {
      console.error('Could not start challenge:', error)
      toast.error(
        tr('startFailed', 'Could not start this challenge. Please try again.'),
      )
      void query.refetch()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative min-h-full shrink-0 bg-gradient-to-b from-[#fffde8] via-[#f6faed] to-[#f4f9f7] px-3 pb-32 max-md:pb-[calc(8rem+env(safe-area-inset-bottom,0px))] pt-6 md:px-8 md:pb-12 md:pt-10">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <header className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-black md:text-3xl">
            {tr('title', 'Your challenges')}
          </h1>
          <AccountMenu />
        </header>
        <div
          role="group"
          aria-label={tr('chooseDomain', 'Choose a domain')}
          className="flex gap-2 overflow-x-auto pb-1"
        >
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={domain === category}
              onClick={() => setDomain(category)}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold ${domain === category ? 'border-primary bg-primary text-white' : 'border-white bg-white text-gray-600'}`}
            >
              {tr(category, category === 'all' ? 'All domains' : category)}
            </button>
          ))}
        </div>
        {!country && (
          <p role="alert" className={cardClass}>
            {tr(
              'noCountry',
              'Select your country in your profile to see challenges.',
            )}
          </p>
        )}
        {query.isPending && !!country && (
          <p role="status" className={cardClass}>
            {tr('loading', 'Loading challenges…')}
          </p>
        )}
        {query.isError && (
          <div role="alert" className={cardClass}>
            <p className="text-sm text-amber-700">
              {tr('loadFailed', 'Could not refresh challenges.')}
            </p>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="mt-2 text-sm font-semibold text-primary"
            >
              {tr('retry', 'Try again')}
            </button>
          </div>
        )}
        {groupTasks.isError && (
          <button
            type="button"
            onClick={() => void groupTasks.refetch()}
            className="rounded-xl bg-amber-50 p-3 text-left text-xs text-amber-800"
          >
            {tr(
              'groupTasksFailed',
              'Some group tasks could not be loaded. Tap to retry.',
            )}
          </button>
        )}
        {query.data &&
          [...active, ...completedWithActions].map((record) => {
            const challenge = challengeMap.get(record.challengeId)!
            return (
              <ChallengeCard
                key={record.challengeId}
                input={query.data!}
                challenge={challenge}
                record={record}
                groupTasks={groupTasks.data || []}
                groupStatusIncomplete={
                  activeIds.length > 0 &&
                  (groupTasks.isPending || groupTasks.isError)
                }
                busy={busy}
                onOpen={openAction}
                tr={tr}
              />
            )
          })}
        {available.map((challenge) => (
          <article key={challenge.id} className={cardClass}>
            <div className="mb-4 flex items-start gap-4">
              <span className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-[#fffddd] md:size-24">
                <DomainIcon category={challenge.category} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold leading-tight text-black md:text-xl">
                  {challenge.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs text-gray-500 md:text-sm">
                  {challengeIntro(challenge) ||
                    tr(challenge.category || 'all', challenge.category || '')}
                </p>
                <div className="mt-3 flex items-center gap-3">
                  <span className="h-2.5 flex-1 rounded-full bg-gray-200" />
                  <span className="text-xs text-gray-500">
                    {tr('notStarted', 'Not started')}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              className={outline}
              disabled={busy}
              onClick={() => setPreview(challenge)}
            >
              {tr('viewChallenge', 'View challenge')}
              <ArrowRight className="size-4" />
            </button>
          </article>
        ))}
        {panel &&
          active.length === 0 &&
          completedWithActions.length === 0 &&
          available.length === 0 && (
            <p className={cardClass}>
              {tr(
                'noChallenges',
                'No active or available challenges in this domain right now.',
              )}
            </p>
          )}

        <Link
          to="/challenges/archive"
          className={`${cardClass} flex items-center gap-4 hover:bg-gray-50`}
        >
          <Archive aria-hidden="true" className="size-8 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold text-black">
              {t('challenges:archive.title')}
            </span>
            <span className="mt-1 block text-sm text-gray-600">
              {t('challenges:archive.description')}
            </span>
          </span>
          <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-primary" />
        </Link>

        <section aria-labelledby="challenge-tools" className="mt-2">
          <h2
            id="challenge-tools"
            className="mb-3 text-lg font-bold text-black"
          >
            {tr('tools', 'Tools you can use')}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Link
              to="/resources/ile"
              className="flex items-center gap-3 rounded-2xl bg-white p-4 text-sm font-semibold shadow-sm"
            >
              <BookOpen className="size-8 shrink-0 text-primary" />
              <span className="flex-1">
                {tr('interactiveLearning', 'Interactive learning')}
              </span>
              <ChevronRight className="size-4 text-gray-500" />
            </Link>
            <Link
              to="/resources/map"
              className="flex items-center gap-3 rounded-2xl bg-white p-4 text-sm font-semibold shadow-sm"
            >
              <MapPin className="size-8 shrink-0 text-primary" />
              <span className="flex-1">
                {tr('circularMap', 'Circular map')}
              </span>
              <ChevronRight className="size-4 text-gray-500" />
            </Link>
            <Link
              to="/resources/utilities"
              className="flex items-center gap-3 rounded-2xl bg-white p-4 text-sm font-semibold shadow-sm"
            >
              <FileText className="size-8 shrink-0 text-primary" />
              <span className="flex-1">{tr('notes', 'Notes')}</span>
              <ChevronRight className="size-4 text-gray-500" />
            </Link>
            <Link
              to="/resources/habits"
              className="flex items-center gap-3 rounded-2xl bg-white p-4 text-sm font-semibold shadow-sm"
            >
              <Clock3 className="size-8 shrink-0 text-primary" />
              <span className="flex-1">
                {tr('habitTracker', 'Habit tracker')}
              </span>
              <ChevronRight className="size-4 text-gray-500" />
            </Link>
          </div>
        </section>
        <button
          type="button"
          onClick={() => setCompletedOpen(true)}
          className="flex items-center gap-2 px-1 py-2 text-left text-sm font-semibold text-primary"
        >
          {tr('viewCompleted', 'View completed challenges')} ({completed.length}
          )<ChevronRight className="size-4" />
        </button>
      </div>

      <Dialog open={completedOpen} onOpenChange={setCompletedOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto p-5">
          <DialogTitle>
            {tr('viewCompleted', 'View completed challenges')}
          </DialogTitle>
          {completed.length === 0 && (
            <p className="text-sm text-gray-500">
              {tr('noCompleted', 'No completed challenges in this domain yet.')}
            </p>
          )}
          {completed.map((record) => (
            <Link
              key={record.challengeId}
              to="/challenges/$id/dashboard"
              params={{ id: record.challengeId }}
              className="flex items-center gap-3 rounded-xl py-3 hover:bg-gray-50"
              onClick={() => setCompletedOpen(false)}
            >
              <CheckCircle2 className="size-5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1 text-sm font-semibold">
                {challengeMap.get(record.challengeId)?.title}
              </span>
              <ChevronRight className="size-4 text-gray-500" />
            </Link>
          ))}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!preview}
        onOpenChange={(open) => {
          if (!open && !busy) setPreview(null)
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto p-5">
          <DialogTitle>
            {preview?.title || tr('viewChallenge', 'View challenge')}
          </DialogTitle>
          {previewImages?.[0]?.signedUrl ? (
            <img
              src={previewImages[0].signedUrl}
              alt=""
              className="mx-auto h-40 max-w-full rounded-2xl object-contain"
            />
          ) : (
            <div className="mx-auto rounded-2xl bg-[#fffddd] p-5">
              <DomainIcon category={preview?.category} />
            </div>
          )}
          {typeof narrative?.text1 === 'string' && (
            <p className="font-semibold text-black">{narrative.text1}</p>
          )}
          {typeof narrative?.text2 === 'string' && (
            <p className="text-sm text-gray-600">{narrative.text2}</p>
          )}
          <button
            type="button"
            disabled={busy || !preview}
            onClick={() => void startChallenge()}
            className={primary}
          >
            {tr('startChallenge', 'Start challenge')}
            <ArrowRight className="size-4" />
          </button>
        </DialogContent>
      </Dialog>
    </div>
  )
}
