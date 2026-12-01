import { useQuery } from '@tanstack/react-query'
import { useAppContext } from '@/hooks/useAppContext'

import type { Schema } from 'amplify/data/resource'
import type { PanelInput, PanelNode } from '@/utils/challengePanel'
import { amplifyClient } from '@/utils/amplifyClient'
import { contentKey, objectValue, parseArray } from '@/utils/challengePanel'

type Challenge = Schema['Challenge']['type']
type Record = Schema['UserChallengeData']['type']
type Task = Schema['UserTaskProgress']['type']
type Badge = Schema['UserBadges']['type']

async function readPages<T>(
  fetchPage: (nextToken?: string) => Promise<{
    data: T[]
    nextToken?: string | null
    errors?: ReadonlyArray<{ message: string }>
  }>,
): Promise<T[]> {
  const rows: T[] = []
  let nextToken: string | undefined
  do {
    const result = await fetchPage(nextToken)
    if (result.errors?.length)
      throw new Error(result.errors.map((e) => e.message).join('; '))
    rows.push(...result.data)
    nextToken = result.nextToken || undefined
  } while (nextToken)
  return rows
}

async function mapLimited<T, R>(
  values: T[],
  load: (value: T) => Promise<R>,
): Promise<R[]> {
  const output: R[] = new Array(values.length)
  let cursor = 0
  await Promise.all(
    Array.from({ length: Math.min(6, values.length) }, async () => {
      while (cursor < values.length) {
        const index = cursor++
        output[index] = await load(values[index])
      }
    }),
  )
  return output
}

function checkErrors(errors?: ReadonlyArray<{ message: string }>) {
  if (errors?.length) throw new Error(errors.map((e) => e.message).join('; '))
}

export function useChallengePanelData(userId: string, country: string) {
  const { isAdmin } = useAppContext()
  return useQuery<PanelInput>({
    queryKey: ['challenge-panel', userId, country, !!isAdmin],
    enabled: !!userId && !!country,
    staleTime: 15_000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    queryFn: async () => {
      const [catalog, records, tasks, badges, stories] = await Promise.all([
        readPages<Challenge>((nextToken) =>
          amplifyClient.models.Challenge.list({
            filter: {
              or: [
                { country: { eq: country.toLowerCase() } },
                { country: { eq: country.toUpperCase() } },
              ],
            },
            limit: 250,
            nextToken,
          }),
        ),
        readPages<Record>((nextToken) =>
          amplifyClient.models.UserChallengeData.list({
            filter: { userId: { eq: userId } },
            limit: 250,
            nextToken,
          }),
        ),
        readPages<Task>((nextToken) =>
          amplifyClient.models.UserTaskProgress.list({
            filter: { userId: { eq: userId } },
            limit: 250,
            nextToken,
          }),
        ),
        readPages<Badge>((nextToken) =>
          amplifyClient.models.UserBadges.list({
            filter: { userId: { eq: userId } },
            limit: 250,
            nextToken,
          }),
        ),
        readPages<Schema['Story']['type']>((nextToken) =>
          amplifyClient.models.Story.list({
            filter: { owner: { eq: userId } },
            limit: 250,
            nextToken,
          }),
        ),
      ])
      // Explicit ownership checks also protect the UI if this is an administrator session.
      const ownRecords = records.filter((row) => row.userId === userId)
      const ownTasks = tasks.filter((row) => row.userId === userId)
      const ownBadges = badges.filter((row) => row.userId === userId)
      const challengeMap = new Map(
        catalog.map((challenge) => [challenge.id, challenge]),
      )
      const missingIds = [
        ...new Set(ownRecords.map((row) => row.challengeId)),
      ].filter((id) => !challengeMap.has(id))
      const missing = await mapLimited(missingIds, async (id) => {
        const result = await amplifyClient.models.Challenge.get({ id })
        checkErrors(result.errors)
        return result.data
      })
      for (const challenge of missing)
        if (challenge) challengeMap.set(challenge.id, challenge)

      const active = ownRecords.filter((row) => row.active === true)
      const currentNodes = await mapLimited(
        [...new Set(active.map((row) => row.currentNodeId))],
        async (id) => {
          const result = await amplifyClient.models.ChallengeNode.get({ id })
          checkErrors(result.errors)
          return result.data
        },
      )
      const nodes: PanelNode[] = currentNodes.filter(
        (node): node is NonNullable<typeof node> => !!node,
      )
      const activeIds = new Set(active.map((row) => row.challengeId))
      const taskPairs = new Map<string, { code: string; country: string }>()
      for (const task of ownTasks.filter((row) =>
        activeIds.has(row.challengeId),
      )) {
        taskPairs.set(contentKey(task.taskCode, task.taskCountry), {
          code: task.taskCode,
          country: task.taskCountry,
        })
      }
      for (const node of nodes.filter((node) => node.type === 'task')) {
        taskPairs.set(contentKey(node.contentCode, country), {
          code: node.contentCode,
          country,
        })
      }
      const quizCodes = new Set(
        nodes
          .filter((node) => node.type === 'quiz')
          .map((node) => node.contentCode),
      )
      for (const record of active)
        for (const value of parseArray(record.quizAttempts)) {
          const attempt = objectValue(value)
          if (typeof attempt?.contentCode === 'string')
            quizCodes.add(attempt.contentCode)
        }
      const [taskContent, quizContent] = await Promise.all([
        mapLimited([...taskPairs.values()], async (pair) => {
          const result = await amplifyClient.models.ContentTask.get(pair)
          checkErrors(result.errors)
          return { pair, data: result.data }
        }),
        mapLimited([...quizCodes], async (code) => {
          const result = await amplifyClient.models.ContentQuiz.get({
            code,
            country,
          })
          checkErrors(result.errors)
          if (!result.data) throw new Error(`Quiz content not found: ${code}`)
          return result.data
        }),
      ])
      return {
        userId,
        country,
        storyChallengeIds: [
          ...new Set(
            stories
              .filter((story) => story.owner === userId && !!story.challengeId)
              .map((story) => story.challengeId!),
          ),
        ],
        isAdmin: !!isAdmin,
        catalog,
        challenges: [...challengeMap.values()],
        records: ownRecords,
        tasks: ownTasks,
        nodes,
        badges: ownBadges,
        tutorialTaskKeys: taskContent
          .filter(({ data }) => data?.tutorial)
          .map(({ pair }) => contentKey(pair.code, pair.country)),
        taskTitles: Object.fromEntries(
          taskContent.map(({ pair, data }) => [
            contentKey(pair.code, pair.country),
            data?.taskName || data?.headerTitle || pair.code,
          ]),
        ),
        quizContent: Object.fromEntries(
          quizContent.map((quiz) => [
            contentKey(quiz.code, quiz.country),
            {
              title: quiz.headerTitle || quiz.code,
              passingScore: quiz.passingScore ?? 80,
            },
          ]),
        ),
      }
    },
  })
}
