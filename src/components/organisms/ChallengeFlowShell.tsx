import { openChallengeLca } from '@/utils/lcaDialog'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation, useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  FileText,
  GraduationCap,
  Users,
  Send,
} from 'lucide-react'
import type { NodeTransitions } from '@/types/challenge'
import type {
  PanelAction,
  PanelInput,
  PanelNode,
  PanelRecord,
} from '@/utils/challengePanel'
import { AccountMenu } from '@/components/organisms/AccountMenu'
import { ChallengeResetButton } from '@/components/organisms/ChallengeResetButton'
import { ChallengeFlowProvider } from '@/components/organisms/ChallengeFlowContext'
import { ChallengeTimeLeft } from '@/components/organisms/ChallengeTimeLeft'
import { useAppContext } from '@/hooks/useAppContext'
import { useChallengePanelData } from '@/hooks/useChallengePanelData'
import { useChallengeDomainGroupTasks } from '@/hooks/useChallengeDomainGroupTasks'
import { useChallengeRequirements } from '@/hooks/useChallengeRequirements'
import { useChallengeProgress } from '@/hooks/useChallengeProgress'
import { challengeSummary } from '@/utils/challengeDomain'
import { changesStage, isChallengeFocusRoute } from '@/utils/challengeFlow'
import { contentKey, dateNumber } from '@/utils/challengePanel'
import { useChallengeResources } from '@/hooks/useChallengeResources'
import { amplifyClient } from '@/utils/amplifyClient'

interface Props {
  id: string
  title: string
  record: PanelRecord & { stage?: number | null }
  currentNode: PanelNode & { transitions: NodeTransitions }
  readOnly: boolean
  children: ReactNode
}

export function ChallengeFlowShell(props: Props) {
  // Focus screens keep their existing full-screen experience and do not fetch the overview.
  const path = useLocation().pathname
  const { userId } = useAppContext()
  // Record reaching resources even on focus screens, without changing the saved node.
  useChallengeResources(userId, props.id, props.record, props.currentNode)
  if (isChallengeFocusRoute(path))
    return <div className="pb-6 md:pb-16">{props.children}</div>
  return <Overview {...props} />
}

function Overview({
  id,
  title,
  record,
  currentNode,
  readOnly,
  children,
}: Props) {
  const { t } = useTranslation(['challenges', 'common', 'experience'])
  const { userId, userCountry } = useAppContext()
  const country = userCountry || ''
  const router = useRouter()
  const path = useLocation().pathname
  const [expanded, setExpanded] = useState<'tasks' | 'quizzes' | 'lca' | null>(
    null,
  )
  const [blockedNode, setBlockedNode] = useState<string | null>(null)
  const panel = useChallengePanelData(userId, country)
  const requirements = useChallengeRequirements(userId, id)
  const groups = useChallengeDomainGroupTasks(
    userId,
    [id],
    country,
  )
  const metadata = useQuery({
    queryKey: ['challenge-dashboard', id],
    queryFn: async () => {
      const result = await amplifyClient.models.Challenge.get({ id })
      if (result.errors?.length) throw new Error(result.errors[0].message)
      if (!result.data) throw new Error('Challenge not found')
      return result.data
    },
  })
  const { data: progress } = useChallengeProgress({
    challengeId: id,
    currentNodeId: record.currentNodeId,
  })
  const completed = !record.active && !!record.completedAt
  const percentage = completed
    ? 100
    : progress && Number.isFinite(progress.percentage)
      ? Math.max(0, Math.min(100, Math.round(progress.percentage)))
      : undefined
  const missing = requirements.data?.filter((task) => !task.completed) || []
  const stageChanging =
    !readOnly && changesStage(currentNode.transitions, record.stage || 0)
  const stageBlocked =
    !readOnly &&
    missing.length > 0 &&
    (stageChanging || blockedNode === currentNode.id)
  const checkingStage = stageChanging && requirements.isPending

  useEffect(() => {
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<{ challengeId: string }>).detail
      if (detail?.challengeId === id) setBlockedNode(currentNode.id)
    }
    window.addEventListener('circleup:challenge-stage-blocked', listener)
    return () =>
      window.removeEventListener('circleup:challenge-stage-blocked', listener)
  }, [id, currentNode.id])

  // Outstanding LCA stays visible even if a separate catalogue/content request fails.
  const fallback: PanelInput = {
    userId,
    country,
    catalog: [],
    challenges: [{ id, title }],
    records: [record],
    nodes: [currentNode],
    tasks: [],
    badges: [],
    taskTitles: {},
    quizContent: {},
  }
  const source = panel.data || fallback
  const input: PanelInput = {
    ...source,
    challenges: source.challenges.some((challenge) => challenge.id === id)
      ? source.challenges
      : [...source.challenges, { id, title }],
    records: [record],
    nodes: [
      ...source.nodes.filter((node) => node.id !== currentNode.id),
      currentNode,
    ],
    tasks: requirements.data
      ? [
        ...source.tasks.filter((task) => task.challengeId !== id),
        ...requirements.data,
      ]
      : source.tasks,
  }
  const summary = challengeSummary(input, record, groups.data || [])
  const tasks = summary?.taskActions || []
  const quizzes = summary?.quizActions || []
  const lca = [...(summary?.lcaActions || [])].sort(
    (a, b) => dateNumber(a.createdAt) - dateNumber(b.createdAt),
  )
  const selected = path.includes('/dashboard/tutorial')
    ? 'behavior'
    : path.includes('/dashboard/resources')
      ? 'resources'
      : 'content'
  const contentRoute = readOnly
    ? '/challenges/$id/dashboard'
    : '/challenges/$id/nodes/start'
  const hasSelectedHabit = Boolean(record.selectedHabitId)
  const tabs: Array<'content' | 'behavior' | 'resources'> = hasSelectedHabit
    ? ['content', 'behavior', 'resources']
    : ['content', 'resources']

  async function openAction(action: PanelAction) {
    if (action.kind === 'story') {
      window.dispatchEvent(
        new CustomEvent('openStoryPost', { detail: { challengeId: id } }),
      )
    } else if (action.kind === 'lca') {
      openChallengeLca({ challengeId: id, requestId: action.lcaRequestId })
    } else if (action.kind === 'personal-task' && action.personalTaskId) {
      await router.navigate({
        to: '/profile/task/$id',
        params: { id: action.personalTaskId },
      })
    } else if (
      action.kind === 'task' &&
      action.code &&
      input?.tutorialTaskKeys?.includes(contentKey(action.code, country))
    ) {
      await router.navigate({
        to: hasSelectedHabit
          ? '/challenges/$id/dashboard/tutorial'
          : contentRoute,
        params: { id },
      })
    } else if (action.current) {
      await router.navigate({ to: contentRoute, params: { id } })
    } else if (action.kind === 'task' && action.code) {
      await router.navigate({
        to: '/challenges/$id/dashboard/tasks/$code',
        params: { id, code: action.code },
      })
    } else if (action.kind === 'quiz' && action.code) {
      // Results provide the existing explicit retake action. Viewing never jumps the saved node.
      await router.navigate({
        to: '/challenges/$id/dashboard/quizzes/$code',
        params: { id, code: action.code },
      })
    }
  }
  const suggested = record.waitingForHabitCompletion
    ? 'habit'
    : stageBlocked
      ? 'task'
      : lca.length
        ? 'lca'
        : tasks.length
          ? 'task'
          : quizzes.length
            ? 'quiz'
            : summary.storyActions.length
              ? 'story'
              : 'continue'
  const suggestion =
    suggested === 'lca'
      ? lca[0]
      : suggested === 'task'
        ? tasks.find((task) => !task.current) || tasks[0]
        : suggested === 'quiz'
          ? quizzes[0]
          : suggested === 'story'
            ? summary.storyActions[0]
            : undefined
  const openSuggested = () => {
    if (suggested === 'habit')
      void router.navigate({
        to: hasSelectedHabit
          ? '/challenges/$id/dashboard/tutorial'
          : contentRoute,
        params: { id },
      })
    else if (suggestion) void openAction(suggestion)
    else if (suggested === 'task')
      void router.navigate({
        to: '/challenges/$id/dashboard/tasks',
        params: { id },
      })
    else void router.navigate({ to: contentRoute, params: { id } })
  }
  const row = (
    kind: 'tasks' | 'quizzes' | 'lca',
    icon: ReactNode,
    label: string,
    detail: string,
    pending = false,
  ) => (
    <button
      type="button"
      aria-expanded={expanded === kind}
      onClick={() => setExpanded(expanded === kind ? null : kind)}
      className="flex w-full items-center gap-3 rounded-xl bg-white/85 px-3 py-3 text-left hover:bg-white"
    >
      <span className="text-primary">{icon}</span>
      <span className="flex-1 text-sm font-semibold text-black">{label}</span>
      <span
        className={`text-xs ${pending ? 'font-semibold text-amber-700' : 'text-gray-600'}`}
      >
        {detail}
      </span>
      {pending && (
        <CircleAlert aria-hidden="true" className="size-5 text-amber-600" />
      )}
      <ChevronRight
        aria-hidden="true"
        className={`size-4 text-gray-500 ${expanded === kind ? 'rotate-90' : ''}`}
      />
    </button>
  )
  const list =
    expanded === 'tasks' ? tasks : expanded === 'quizzes' ? quizzes : lca
  return (
    <ChallengeFlowProvider value={{ stageBlocked, checkingStage }}>
      <div className="relative min-h-full bg-[#fcfdf8] pb-6 md:pb-12">
        <div className="relative z-30 flex items-center gap-3 px-4 py-4 md:px-8">
          <Link
            to="/challenges"
            aria-label={t('common:challenges')}
            className="rounded-full bg-white p-2 text-primary shadow-sm"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <h1 className="min-w-0 flex-1 text-lg font-bold leading-tight text-black">
            {title}
          </h1>
          <AccountMenu />
        </div>
        <section
          aria-label={t('challenges:flow.overview')}
          className="relative z-20 mx-3 rounded-3xl bg-gradient-to-br from-[#e8f36a] to-[#f6f9ce] p-4 shadow-sm md:mx-8 md:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-black">
              {t('challenges:flow.overview')}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <ChallengeResetButton challengeId={id} />
              <Link
                to="/challenges/group/$ownerId/$challengeId"
                params={{ ownerId: userId, challengeId: id }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs font-semibold text-primary"
              >
                <Users className="size-4" />
                {t('common:community')}
              </Link>
            </div>
          </div>
          <div className="mb-4 flex items-center gap-3">
            <div
              role="progressbar"
              aria-label={title}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percentage}
              className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/80"
            >
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${percentage ?? 0}%` }}
              />
            </div>
            <span className="text-sm font-semibold text-primary">
              {percentage === undefined ? '—' : `${percentage}%`}
            </span>
          </div>
          {metadata.data?.endTime && !completed && (
            <div className="mb-3 flex justify-end">
              <ChallengeTimeLeft endTime={metadata.data.endTime} />
            </div>
          )}
          <div className="space-y-2">
            {row(
              'tasks',
              <ClipboardList className="size-5" />,
              t('challenges:tasks'),
              !panel.isPending
                ? t('challenges:domainDashboard.doneTodo', {
                  done: summary.tasksDone,
                  todo: tasks.length,
                })
                : t('common:loading'),
            )}
            {row(
              'quizzes',
              <GraduationCap className="size-5" />,
              t('challenges:quizzes'),
              panel.data
                ? t('challenges:domainDashboard.doneTodo', {
                  done: summary.quizzesDone,
                  todo: quizzes.length,
                })
                : t('common:loading'),
            )}
            {row(
              'lca',
              <FileText className="size-5" />,
              t('challenges:panel.lcaResponses'),
              lca.length
                ? t('challenges:panel.pendingCount', { count: lca.length })
                : t('challenges:domainDashboard.noLcaPending'),
              lca.length > 0,
            )}
          </div>
          {/*  <Link to="/challenges/$id/dashboard/impact" params={{ id: id }} className="my-3 block text-sm font-semibold text-primary underline">{t('experience:lcaFollowup.overview')}</Link> */}
          {completed && (
            <button
              type="button"
              disabled={!summary.storyActions.length}
              onClick={() => {
                const action = summary.storyActions[0]
                if (action) void openAction(action)
              }}
              className="mt-2 flex w-full items-center gap-3 rounded-xl bg-white/85 px-3 py-3 text-left disabled:opacity-60"
            >
              <Send className="size-5 text-primary" />
              <span className="flex-1 text-sm font-semibold">
                {t('experience:story.title')}
              </span>
              <span className="text-xs text-gray-600">
                {!panel.data
                  ? t('common:loading')
                  : summary.storyActions.length
                    ? t('experience:story.action')
                    : t('experience:story.published')}
              </span>
              <ChevronRight className="size-4" />
            </button>
          )}
          {expanded === 'tasks' && summary.completedGroupTasks.map(task => <Link key={`done:${task.assignmentId}`} to={task.personalTaskId ? '/profile/task/$id' : '/challenges/$id/dashboard/tasks/$code'} params={task.personalTaskId ? { id: task.personalTaskId } : { id, code: task.taskCode || '' }} className="mt-2 flex items-center justify-between rounded-xl bg-white px-3 py-3 text-sm text-gray-600"><span>{task.title}</span><span>{t('common:completed')}</span></Link>)}
          {expanded && (
            <div className="mt-3 rounded-xl bg-white p-3">
              {list.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => {
                    void openAction(action)
                  }}
                  className="flex w-full items-center justify-between gap-3 border-b border-gray-100 py-3 text-left text-sm last:border-0"
                >
                  <span>
                    {action.kind === 'lca'
                      ? t(
                        action.context === 'completion'
                          ? 'challenges:domainDashboard.finalReflection'
                          : 'challenges:domainDashboard.taskReflection',
                      )
                      : action.title}
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-primary" />
                </button>
              ))}
              {!list.length && (
                <p className="py-2 text-sm text-gray-500">
                  {t('challenges:domainDashboard.nothingPending')}
                </p>
              )}
              {expanded === 'lca' && (
                <Link
                  to="/challenges/$id/dashboard/impact"
                  params={{ id }}
                  className="mt-2 block text-sm font-semibold text-primary"
                >
                  {t('challenges:myImpact')} →
                </Link>
              )}
              {expanded === 'tasks' && (
                <Link
                  to="/challenges/$id/dashboard/tasks"
                  params={{ id }}
                  className="mt-2 block text-sm font-semibold text-primary"
                >
                  {t('challenges:domainDashboard.viewTasks')} →
                </Link>
              )}
              {expanded === 'quizzes' && (
                <Link
                  to="/challenges/$id/dashboard/quizzes"
                  params={{ id }}
                  className="mt-2 block text-sm font-semibold text-primary"
                >
                  {t('challenges:domainDashboard.viewQuizzes')} →
                </Link>
              )}
            </div>
          )}
          {suggested !== 'continue' && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/70 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-black">
                  {t('challenges:flow.nextStep')}:{' '}
                  {suggested === 'story'
                    ? t('experience:story.action')
                    : t(`challenges:flow.suggest_${suggested}`)}
                </p>
                {stageBlocked && (
                  <p className="mt-1 text-xs text-gray-600">
                    {t('challenges:completeAllTasksBeforeContinuing')}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={openSuggested}
                className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white"
              >
                {t('challenges:flow.open')} →
              </button>
            </div>
          )}
          {(panel.isError ||
            requirements.isError ||
            groups.isError ||
            metadata.isError) && (
              <div className="mt-3 rounded-xl bg-white p-3 text-xs text-gray-600">
                {t('challenges:flow.statusError')}{' '}
                <button
                  type="button"
                  onClick={() => {
                    void panel.refetch()
                    void requirements.refetch()
                    void groups.refetch()
                    void metadata.refetch()
                  }}
                  className="font-semibold text-primary"
                >
                  {t('common:retry')}
                </button>
              </div>
            )}
          {stageBlocked && (
            <p
              role="status"
              className="mt-3 text-sm font-semibold text-primary"
            >
              {t('challenges:flow.stageLocked')}
            </p>
          )}
        </section>
        <nav
          aria-label={t('challenges:flow.sections')}
          className="relative z-10 mx-4 mt-4 flex border-b border-gray-200 md:mx-8"
        >
          {tabs.map((tab) => (
            <Link
              key={tab}
              to={
                tab === 'content'
                  ? contentRoute
                  : tab === 'behavior'
                    ? '/challenges/$id/dashboard/tutorial'
                    : '/challenges/$id/dashboard/resources'
              }
              params={{ id }}
              preload={false}
              aria-current={selected === tab ? 'page' : undefined}
              className={`flex-1 border-b-2 px-2 py-3 text-center text-sm font-semibold ${selected === tab ? 'border-primary text-primary' : 'border-transparent text-gray-500'}`}
            >
              {tab === 'resources'
                ? t('experience:resources.tab')
                : t(`challenges:flow.${tab}`)}
            </Link>
          ))}
        </nav>
        <div className="relative z-0">{children}</div>
      </div>
    </ChallengeFlowProvider>
  )
}
