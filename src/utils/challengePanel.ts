import { canStartChallenge } from '../../amplify/shared/challengeAvailability'

export { challengeWindow } from '../../amplify/shared/challengeAvailability'

// Shared data rules for the challenge overview.
export interface PanelChallenge {
  id: string
  title: string
  category?: string | null
  country?: string | null
  startTime?: string | null
  endTime?: string | null
  isVisible?: boolean | null
}

export interface PanelRecord {
  userId: string
  challengeId: string
  currentNodeId: string
  selectedHabitId?: string | null
  active?: boolean | null
  waitingForHabitCompletion?: boolean | null
  startedAt?: string | null
  completedAt?: string | null
  pendingLca?: boolean | null
  pendingLcaContext?: 'task' | 'completion' | null
  deferredLcaRequests?: unknown
  quizAttempts?: unknown
  pendingStoryPrompt?: boolean | null
}

export interface PanelNode {
  id: string
  challengeId: string
  type?: string | null
  contentCode: string
}

export interface PanelTask {
  userId: string
  challengeId: string
  taskCode: string
  taskCountry: string
  completed?: boolean | null
  startedAt?: string | null
}

export interface PanelBadge {
  badgeCode: string
  dateEarned?: string | null
}

export type PanelActionKind =
  'task' | 'quiz' | 'lca' | 'continue' | 'personal-task' | 'story'

export interface PanelAction {
  id: string
  kind: PanelActionKind
  challengeId: string
  challengeTitle: string
  title: string
  createdAt: string
  endTime?: string | null
  code?: string
  nodeId?: string
  current?: boolean
  personalTaskId?: string
  lcaRequestId?: string
  context?: 'task' | 'completion'
  // A recorded unsuccessful quiz can be reopened through the existing retake action.
  canRetake?: boolean
}

export interface PanelInput {
  storyChallengeIds?: string[]
  isAdmin?: boolean
  tutorialTaskKeys?: string[]
  userId: string
  country: string
  catalog: PanelChallenge[]
  challenges: PanelChallenge[]
  records: PanelRecord[]
  nodes: PanelNode[]
  tasks: PanelTask[]
  badges: PanelBadge[]
  taskTitles: Record<string, string>
  quizContent: Record<string, { title: string; passingScore: number }>
}

export function parseArray(value: unknown): unknown[] {
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return []
    }
  }
  return Array.isArray(value) ? value : []
}

export function objectValue(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

export function dateNumber(value?: string | null): number {
  const parsed = value ? Date.parse(value) : NaN
  return Number.isFinite(parsed) ? parsed : 0
}

export function contentKey(code: string, country: string): string {
  return JSON.stringify([code, country])
}

export function isCompleted(record: PanelRecord): boolean {
  return record.active === false && !!record.completedAt
}

export function availableChallenges(input: PanelInput, now = Date.now()) {
  return unstartedChallenges(input).filter((challenge) =>
    canStartChallenge(challenge, { now, isAdmin: input.isAdmin }),
  )
}

export function archivedChallenges(input: PanelInput, now = Date.now()) {
  return unstartedChallenges(input)
    .filter(
      (challenge): challenge is PanelChallenge & { endTime: string } =>
        !!challenge.endTime && canStartChallenge(challenge, { now, fromArchive: true }),
    )
    .sort(
      (a, b) => dateNumber(b.endTime) - dateNumber(a.endTime) || a.title.localeCompare(b.title),
    )
}

function unstartedChallenges(input: PanelInput) {
  const started = new Set(
    input.records
      .filter((r) => r.userId === input.userId)
      .map((r) => r.challengeId),
  )
  return input.catalog.filter((challenge) => {
    if (
      !input.country ||
      challenge.country?.toLowerCase() !== input.country.toLowerCase()
    )
      return false
    return !started.has(challenge.id)
  })
}

export function buildChallengePanel(input: PanelInput) {
  const records = input.records.filter((r) => r.userId === input.userId)
  const challengeMap = new Map(input.challenges.map((c) => [c.id, c]))
  const nodeMap = new Map(input.nodes.map((n) => [n.id, n]))
  const active = records.filter((r) => r.active === true && !isCompleted(r))
  const completed = records
    .filter(isCompleted)
    .sort((a, b) => dateNumber(b.completedAt) - dateNumber(a.completedAt))
  const actions: PanelAction[] = []
  let tasksDone = 0
  let quizzesDone = 0
  const countedTasks = new Set<string>()

  for (const record of records) {
    const challenge = challengeMap.get(record.challengeId)
    if (!challenge) continue // Deleted challenges have no usable destination.
    const current = nodeMap.get(record.currentNodeId)
    const base = {
      challengeId: challenge.id,
      challengeTitle: challenge.title,
      endTime: challenge.endTime,
      createdAt: record.startedAt || '',
    }

    const requestIds = new Set<string>()
    for (const value of parseArray(record.deferredLcaRequests)) {
      const request = objectValue(value)
      if (
        !request ||
        typeof request.id !== 'string' ||
        typeof request.nodeId !== 'string' ||
        (request.context !== 'task' && request.context !== 'completion') ||
        requestIds.has(request.id)
      )
        continue
      requestIds.add(request.id)
      actions.push({
        ...base,
        id: `lca:${challenge.id}:${request.id}`,
        kind: 'lca',
        title: '',
        lcaRequestId: request.id,
        nodeId: request.nodeId,
        context: request.context,
        createdAt:
          typeof request.createdAt === 'string'
            ? request.createdAt
            : base.createdAt,
      })
    }
    // Older blocking LCA requests have no deferred request ID.
    if (record.pendingLca)
      actions.push({
        ...base,
        id: `lca:${challenge.id}:legacy`,
        kind: 'lca',
        title: '',
        context: record.pendingLcaContext || 'task',
      })

    // A published story, rather than dismissing a prompt, resolves this suggestion.
    if (
      isCompleted(record) &&
      input.storyChallengeIds &&
      !input.storyChallengeIds.includes(challenge.id)
    ) {
      actions.push({
        ...base,
        id: `story:${challenge.id}`,
        kind: 'story',
        title: '',
        createdAt: record.completedAt || base.createdAt,
      })
    }

    // Completed challenges remain eligible for LCA; their task/quiz routes are read-only.
    if (!active.includes(record)) continue
    const tasks = input.tasks.filter(
      (task) =>
        task.userId === input.userId && task.challengeId === challenge.id,
    )
    for (const task of tasks) {
      const key = `${challenge.id}:${contentKey(task.taskCode, task.taskCountry)}`
      if (countedTasks.has(key)) continue
      countedTasks.add(key)
      if (task.completed) {
        tasksDone++
        continue
      }
      actions.push({
        ...base,
        id: `task:${key}`,
        kind: 'task',
        code: task.taskCode,
        title:
          input.taskTitles[contentKey(task.taskCode, task.taskCountry)] ||
          task.taskCode,
        current:
          current?.type === 'task' && current.contentCode === task.taskCode,
        createdAt: task.startedAt || base.createdAt,
      })
    }
    if (
      current?.type === 'task' &&
      !tasks.some((task) => task.taskCode === current.contentCode)
    ) {
      actions.push({
        ...base,
        id: `task:${challenge.id}:${current.id}`,
        kind: 'task',
        code: current.contentCode,
        title:
          input.taskTitles[contentKey(current.contentCode, input.country)] ||
          current.contentCode,
        current: true,
      })
    }

    const attemptsByCode = new Map<string, Record<string, unknown>[]>()
    for (const value of parseArray(record.quizAttempts)) {
      const attempt = objectValue(value)
      if (!attempt || typeof attempt.contentCode !== 'string') continue
      const list = attemptsByCode.get(attempt.contentCode) || []
      list.push(attempt)
      attemptsByCode.set(attempt.contentCode, list)
    }
    if (current?.type === 'quiz' && !attemptsByCode.has(current.contentCode))
      attemptsByCode.set(current.contentCode, [])
    for (const [code, attempts] of attemptsByCode) {
      const content = input.quizContent[contentKey(code, input.country)]
      // Do not claim a pass/fail if the passing threshold could not be loaded.
      const passed =
        !!content &&
        attempts.some(
          (a) =>
            typeof a.score === 'number' &&
            Number.isFinite(a.score) &&
            a.score >= content.passingScore,
        )
      if (passed) {
        quizzesDone++
        continue
      }
      const attemptNode = attempts.find(
        (a) => typeof a.nodeId === 'string',
      )?.nodeId
      const currentQuiz =
        current?.type === 'quiz' && current.contentCode === code
      const nodeId = currentQuiz
        ? current.id
        : typeof attemptNode === 'string'
          ? attemptNode
          : undefined
      const firstDate = attempts
        .map((a) => (typeof a.date === 'string' ? a.date : ''))
        .filter(Boolean)
        .sort((a, b) => dateNumber(a) - dateNumber(b))[0]
      actions.push({
        ...base,
        id: `quiz:${challenge.id}:${code}`,
        kind: 'quiz',
        code,
        title: content?.title || code,
        current: currentQuiz && !record.waitingForHabitCompletion,
        nodeId,
        canRetake: !!nodeId && !record.waitingForHabitCompletion,
        createdAt: firstDate || base.createdAt,
      })
    }
  }

  const badgeMap = new Map<string, PanelBadge>()
  for (const badge of input.badges) {
    const existing = badgeMap.get(badge.badgeCode)
    if (
      !existing ||
      dateNumber(badge.dateEarned) > dateNumber(existing.dateEarned)
    )
      badgeMap.set(badge.badgeCode, badge)
  }
  const badges = [...badgeMap.values()].sort(
    (a, b) => dateNumber(b.dateEarned) - dateNumber(a.dateEarned),
  )
  return { active, completed, actions, tasksDone, quizzesDone, badges }
}

export function recommendNextAction(
  actions: PanelAction[],
  now = Date.now(),
): PanelAction | undefined {
  const priority = (action: PanelAction) => {
    if (action.kind === 'lca') return 0
    if (action.kind === 'story') return 3
    const deadline = dateNumber(action.endTime)
    return deadline > now && deadline - now <= 7 * 86400000 ? 1 : 2
  }
  return [...actions].sort(
    (a, b) =>
      priority(a) - priority(b) ||
      (priority(a) === 1 ? dateNumber(a.endTime) - dateNumber(b.endTime) : 0) ||
      dateNumber(a.createdAt) - dateNumber(b.createdAt) ||
      a.id.localeCompare(b.id),
  )[0]
}
