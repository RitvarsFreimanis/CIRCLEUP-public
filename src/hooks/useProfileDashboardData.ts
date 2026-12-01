import { useQuery } from '@tanstack/react-query'
import type { Schema } from 'amplify/data/resource'
import { amplifyClient } from '@/utils/amplifyClient'

type PersonalTask = Schema['PersonalTask']['type']
type TaskProgress = Schema['PersonalTaskProgress']['type']
type User = Schema['UserProfile']['type']
type Event = Schema['ChallengeGroupEvent']['type']
type Attendance = Schema['ChallengeGroupEventAttendee']['type']

async function pages<T>(load: (nextToken?: string) => Promise<{
  data: T[]; nextToken?: string | null; errors?: ReadonlyArray<{ message: string }>
}>): Promise<T[]> {
  const rows: T[] = []
  let token: string | undefined
  do {
    const result = await load(token)
    if (result.errors?.length) throw new Error(result.errors.map(error => error.message).join('; '))
    rows.push(...result.data)
    token = result.nextToken || undefined
  } while (token)
  return rows
}

async function limited<T, R>(values: T[], load: (value: T) => Promise<R>): Promise<R[]> {
  const result: R[] = new Array(values.length)
  let cursor = 0
  await Promise.all(Array.from({ length: Math.min(values.length, 6) }, async () => {
    while (cursor < values.length) { const index = cursor++; result[index] = await load(values[index]) }
  }))
  return result
}

export function useProfilePersonalTasks(userId: string) {
  return useQuery({
    queryKey: ['profile-personal-task-summary', userId], enabled: !!userId,
    staleTime: 15_000, refetchOnMount: 'always', refetchOnWindowFocus: true,
    refetchInterval: 60_000, refetchIntervalInBackground: false,
    queryFn: async () => {
      const [tasks, progress] = await Promise.all([
        pages<PersonalTask>(nextToken => amplifyClient.models.PersonalTask.list({ filter: { ownerId: { eq: userId } }, limit: 250, nextToken })),
        pages<TaskProgress>(nextToken => amplifyClient.models.PersonalTaskProgress.list({ filter: { userId: { eq: userId } }, limit: 250, nextToken })),
      ])
      const ownProgress = progress.filter(row => row.userId === userId)
      const taskMap = new Map(tasks.filter(task => task.ownerId === userId).map(task => [task.id, task]))
      const missing = [...new Set(ownProgress.map(row => row.personalTaskId))].filter(id => !taskMap.has(id))
      const linked = await limited(missing, async id => {
        const result = await amplifyClient.models.PersonalTask.get({ id })
        if (result.errors?.length) throw new Error(result.errors[0].message)
        return result.data
      })
      for (const task of linked) if (task) taskMap.set(task.id, task)
      return { tasks: [...taskMap.values()], progress: ownProgress }
    },
  })
}

export function useProfileHouseholdMembers(householdId?: string | null) {
  return useQuery({
    queryKey: ['profile-household-members', householdId], enabled: !!householdId,
    staleTime: 30_000, refetchOnMount: 'always', refetchOnWindowFocus: true,
    queryFn: async () => {
      if (!householdId) return []
      const members = await pages<User>(nextToken => amplifyClient.models.UserProfile.list({
        filter: { householdId: { eq: householdId } }, limit: 100, nextToken,
      }))
      return members.filter(user => user.householdId === householdId)
    },
  })
}

export function useProfileEvents(userId: string) {
  return useQuery({
    queryKey: ['profile-event-preview', userId], enabled: !!userId,
    staleTime: 30_000, refetchOnMount: 'always', refetchOnWindowFocus: true,
    queryFn: async () => {
      const [created, attendance] = await Promise.all([
        pages<Event>(nextToken => amplifyClient.models.ChallengeGroupEvent.list({ filter: { createdBy: { eq: userId } }, limit: 250, nextToken })),
        pages<Attendance>(nextToken => amplifyClient.models.ChallengeGroupEventAttendee.list({ filter: { userId: { eq: userId } }, limit: 250, nextToken })),
      ])
      const eventMap = new Map(created.filter(event => event.createdBy === userId).map(event => [event.id, event]))
      const ids = [...new Set(attendance.filter(row => row.userId === userId && row.attending).map(row => row.eventId))].filter(id => !eventMap.has(id))
      const attending = await limited(ids, async id => {
        const result = await amplifyClient.models.ChallengeGroupEvent.get({ id })
        if (result.errors?.length) throw new Error(result.errors[0].message)
        return result.data
      })
      for (const event of attending) if (event) eventMap.set(event.id, event)
      return [...eventMap.values()]
    },
  })
}
