// Small, defensive adapters for existing JSON content and progress records.
export function richText(value: unknown): string {
  if (typeof value === 'string') {
    try {
      return richText(JSON.parse(value))
    } catch {
      return value
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    }
  }
  if (Array.isArray(value))
    return value.map(richText).filter(Boolean).join(' ').trim()
  if (!value || typeof value !== 'object') return ''
  const item = value as { text?: unknown; content?: unknown }
  return typeof item.text === 'string' ? item.text : richText(item.content)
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

export function firstImage(value: unknown): string | undefined {
  if (typeof value === 'string') {
    try {
      return firstImage(JSON.parse(value))
    } catch {
      return undefined
    }
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = firstImage(item)
      if (found) return found
    }
  } else if (value && typeof value === 'object') {
    const node = value as {
      type?: string
      attrs?: Record<string, unknown>
      content?: unknown
    }
    if (node.type === 'image') {
      for (const key of ['data-path', 'title', 'src']) {
        const path = node.attrs?.[key]
        if (
          typeof path === 'string' &&
          (/^(content|public|protected|private)\//.test(path) ||
            /^https?:\/\//.test(path))
        )
          return path
      }
    }
    return firstImage(node.content)
  }
}

export type HabitTimingInput = {
  secondsBetweenCheckIn?: number | null
  progress?: {
    lastCheckInAt?: string | null
    customSecondsBetweenCheckIn?: number | null
  } | null
}
export function habitTiming(habit: HabitTimingInput, now: number) {
  const interval =
    habit.progress?.customSecondsBetweenCheckIn ||
    habit.secondsBetweenCheckIn ||
    86400
  const parsed = Date.parse(habit.progress?.lastCheckInAt || '')
  const last = Number.isFinite(parsed) ? parsed : undefined
  const next = last === undefined ? now : last + interval * 1000
  return { interval, last, next, ready: next <= now }
}
export function localDay(value: number | Date): string {
  const d = new Date(value)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
