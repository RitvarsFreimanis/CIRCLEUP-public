import { challengeHabitProgress } from '@/utils/challengeHabitProgress'
import { reportLinksForChallenge } from '@/utils/habitReportLinks'
import { useQuery } from '@tanstack/react-query'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll, throwIfErrors } from '@/utils/amplifyUtils'
import { savingsEntries } from '@/utils/habitOverview'
import type {
  HabitChallengeLink,
  HabitCheckInEntry,
} from '@/utils/habitOverview'

export function useHabitHistory(userId: string, start: Date, end: Date) {
  return useQuery<HabitCheckInEntry[]>({
    queryKey: ['habit-history', userId, start.toISOString(), end.toISOString()],
    enabled: !!userId,
    queryFn: async () => {
      const history = await listAll<HabitCheckInEntry>(
        amplifyClient.models.HabitCheckIn.list,
        {
          filter: {
            userId: { eq: userId },
            occurredAt: { between: [start.toISOString(), end.toISOString()] },
          },
          limit: 250,
        },
      )
      return history.filter((entry) => entry.userId === userId)
    },
    staleTime: 30_000,
  })
}

export function useHabitOverview(userId: string) {
  return useQuery<HabitChallengeLink[]>({
    queryKey: ['habit-overview', userId],
    enabled: !!userId,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const [allRecords, allTasks, checkIns, reportLinks] = await Promise.all([
        listAll<any>(amplifyClient.models.UserChallengeData.list, {
          filter: { userId: { eq: userId } },
          limit: 250,
        }),
        listAll<any>(amplifyClient.models.UserTaskProgress.list, {
          filter: { userId: { eq: userId } },
          limit: 250,
        }),
        listAll<any>(amplifyClient.models.HabitCheckIn.list, {
          filter: { userId: { eq: userId } },
          limit: 250,
        }),
        listAll<any>(amplifyClient.models.HabitSavingsLink.list, {
          filter: { userId: { eq: userId } },
          limit: 250,
        }),
      ])
      const reports = checkIns.filter(
        (event) =>
          event.userId === userId && event.savingsStatus === 'REPORTED',
      )
      const reportEntries = (event: any) =>
        savingsEntries(event.savingsEntries).map((entry) => ({
          ...entry,
          reportId: event.id,
          occurredAt: event.occurredAt,
        }))
      const records = allRecords.filter((record) => record.userId === userId)
      const tasks = allTasks.filter((task) => task.userId === userId)
      const contents = new Map<string, Promise<any>>()
      const challenges: HabitChallengeLink[] = await Promise.all(
        records.map(async (record) => {
          const challenge = await amplifyClient.models.Challenge.get({
            id: record.challengeId,
          })
          throwIfErrors(challenge.errors)
          const requirement = record.selectedHabitId
            ? await amplifyClient.models.ChallengeHabit.get({
                challengeId: record.challengeId,
                habitId: record.selectedHabitId,
              })
            : null
          throwIfErrors(requirement?.errors)
          const completion = record.selectedHabitId
            ? challengeHabitProgress(
                record,
                requirement?.data?.requiredCompletions,
                checkIns,
                reportLinks,
              )
            : {}

          const activities = await Promise.all(
            tasks
              .filter((task) => task.challengeId === record.challengeId)
              .map(async (task) => {
                const key = JSON.stringify([task.taskCode, task.taskCountry])
                if (!contents.has(key)) {
                  contents.set(
                    key,
                    amplifyClient.models.ContentTask.get({
                      code: task.taskCode,
                      country: task.taskCountry,
                    }).then((result: any) => {
                      throwIfErrors(result.errors)
                      return result.data
                    }),
                  )
                }
                const content = await contents.get(key)
                return {
                  key,
                  title:
                    content?.taskName || content?.headerTitle || task.taskCode,
                  completed: !!task.completed,
                }
              }),
          )
          return {
            id: record.challengeId,
            title: challenge.data?.title || '',
            habitId: record.selectedHabitId,
            active: record.active === true,
            ...completion,
            entries: [
              ...savingsEntries(record.lcaResponses),
              ...reports
                .filter((event) =>
                  reportLinksForChallenge(record, event, reportLinks),
                )
                .flatMap(reportEntries),
            ],
            tasks: activities,
          }
        }),
      )
      const standalone = reports.filter(
        (event) =>
          !records.some((record) =>
            reportLinksForChallenge(record, event, reportLinks),
          ),
      )
      for (const habitId of [
        ...new Set(standalone.map((event) => event.habitId)),
      ]) {
        const habit = await amplifyClient.models.Habit.get({ id: habitId })
        throwIfErrors(habit.errors)
        challenges.push({
          id: `habit:${habitId}`,
          kind: 'habit',
          habitId,
          title: habit.data?.title || '',
          active: false,
          entries: standalone
            .filter((event) => event.habitId === habitId)
            .flatMap(reportEntries),
          tasks: [],
        })
      }
      return challenges
    },
  })
}
