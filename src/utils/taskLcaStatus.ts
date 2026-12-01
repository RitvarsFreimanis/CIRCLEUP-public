export type TaskLcaStatus = 'pending' | 'responded' | 'unfinished' | 'unknown'
export interface TaskLcaSource {
  key: string
  title: string
  description: string
  tutorial?: boolean
  completed: boolean
  aliases: string[]
  taskCode?: string
  taskCountry: string
  personalTaskId?: string
}
export interface TaskLcaRequest {
  id: string
  nodeId: string
  context: 'task' | 'completion'
  createdAt: string
}
export interface TaskLcaRow extends TaskLcaSource {
  status: TaskLcaStatus
  requests: TaskLcaRequest[]
}
export function jsonArray(value: unknown): unknown[] {
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return []
    }
  }
  return Array.isArray(value) ? value : []
}
export function taskLcaRows(
  sources: TaskLcaSource[],
  pending: TaskLcaRequest[],
  resolved: unknown,
): TaskLcaRow[] {
  const history = new Set(
    jsonArray(resolved).filter((id): id is string => typeof id === 'string'),
  )
  return sources.map((source) => {
    const requests = pending.filter(
      (request) =>
        request.context === 'task' && source.aliases.includes(request.id),
    )
    const status: TaskLcaStatus = requests.length
      ? 'pending'
      : source.aliases.some((id) => history.has(id))
        ? 'responded'
        : source.completed
          ? 'unknown'
          : 'unfinished'
    return { ...source, status, requests }
  })
}
