import type {
  PanelAction,
  PanelChallenge,
  PanelInput,
  PanelRecord,
} from '@/utils/challengePanel'
import {
  buildChallengePanel,
  objectValue,
  parseArray,
} from '@/utils/challengePanel'

export type ChallengeDomain =
  'all' | 'Food' | 'Packaging' | 'Textile' | 'Electronics'

export interface ChallengeGroupTask {
  assignmentId: string
  userId: string
  challengeId: string
  ownerId: string
  title: string
  completed: boolean
  createdAt: string
  personalTaskId?: string
  taskCode?: string
  taskCountry?: string
}

export function matchesDomain(
  challenge: PanelChallenge,
  domain: ChallengeDomain,
): boolean {
  return domain === 'all' || challenge.category === domain
}

export function challengeIntro(challenge: PanelChallenge): string {
  const value = objectValue(challenge)
  const stages = parseArray(value?.narrativeStages).map(objectValue)
  const first = stages.find((stage) => stage?.stage === 0) || stages[0]
  return typeof first?.text2 === 'string' ? first.text2 : ''
}

export function challengeSummary(
  input: PanelInput,
  record: PanelRecord,
  groupTasks: ChallengeGroupTask[],
) {
  // Reuse existing challenge/LCA rules, scoped to exactly one challenge.
  const base = buildChallengePanel({ ...input, records: [record] })
  const taskActions = base.actions.filter((action) => action.kind === 'task')
  let tasksDone = base.tasksDone
  const seen = new Set<string>()
  const challenge = input.challenges.find(
    (value) => value.id === record.challengeId,
  )

  if (record.userId === input.userId && challenge) {
    for (const task of groupTasks) {
      if (
        task.userId !== input.userId ||
        task.challengeId !== record.challengeId
      )
        continue
      const key = task.personalTaskId
        ? `personal:${task.personalTaskId}`
        : `task:${task.taskCode}:${task.taskCountry}`
      if (seen.has(key)) continue
      seen.add(key)
      // A group assignment of a normal challenge task must not count it twice.
      const alreadyTracked =
        !task.personalTaskId &&
        task.taskCode &&
        (input.tasks.some(
          (row) =>
            row.userId === input.userId &&
            row.challengeId === record.challengeId &&
            row.taskCode === task.taskCode &&
            row.taskCountry === task.taskCountry,
        ) ||
          taskActions.some(
            (action) =>
              action.kind === 'task' &&
              action.code === task.taskCode &&
              task.taskCountry === input.country,
          ))
      if (alreadyTracked) continue
      if (task.completed) {
        tasksDone++
        continue
      }
      const action: PanelAction = {
        id: `group:${record.challengeId}:${key}`,
        kind: task.personalTaskId ? 'personal-task' : 'task',
        personalTaskId: task.personalTaskId,
        code: task.taskCode,
        challengeId: record.challengeId,
        challengeTitle: challenge.title,
        title: task.title,
        createdAt: task.createdAt,
        endTime: challenge.endTime,
        current: false,
      }
      if (action.personalTaskId || action.code) taskActions.push(action)
    }
  }
  return {
    tasksDone,
    completedGroupTasks: groupTasks.filter(task => task.userId === input.userId && task.challengeId === record.challengeId && task.completed),
    taskActions,
    quizzesDone: base.quizzesDone,
    quizActions: base.actions.filter((action) => action.kind === 'quiz'),
    lcaActions: base.actions.filter((action) => action.kind === 'lca'),
    storyActions: base.actions.filter((action) => action.kind === 'story'),
  }
}
