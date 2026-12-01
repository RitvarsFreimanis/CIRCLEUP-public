export interface HabitSlot {
  index: number
  checkInId: string | null
  manual: boolean
}
export function parseSlots(value: unknown): HabitSlot[] | null {
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      return null
    }
  }
  return Array.isArray(value) ? (value as HabitSlot[]) : null
}
export function requiredHabitOccurrences(value: unknown) {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : 1
}
export function autoEligible(event: any, state: any) {
  if (event.userId !== state.userId || event.habitId !== state.selectedHabitId)
    return false
  const date = Date.parse(event.occurredAt)
  const selected = Date.parse(state.habitSelectedAt)
  if (!Number.isFinite(date)) return false
  if (Array.isArray(event.challengeIds))
    return (
      event.challengeIds.includes(state.challengeId) &&
      (!Number.isFinite(selected) || date >= selected)
    )
  if (Number.isFinite(selected)) return date >= selected
  // Snapshot evidence records the actual relationship at check-in time. Do not
  // guess the habit selection date from the earlier challenge start date.
  return event.challengeIds?.includes(state.challengeId) === true
}
export function planHabitSlots(
  state: any,
  events: any[],
  required: number,
  legacy: any[] = [],
): HabitSlot[] {
  const owned = [
    ...new Map(
      events
        .filter(
          (event) =>
            event.userId === state.userId &&
            event.habitId === state.selectedHabitId,
        )
        .map((event) => [event.id, event]),
    ).values(),
  ].sort(
    (a, b) =>
      Date.parse(b.occurredAt) - Date.parse(a.occurredAt) ||
      a.id.localeCompare(b.id),
  )
  const old = parseSlots(state.habitSlots)
  const legacyIds = new Set(
    legacy
      .filter(
        (link) =>
          link.userId === state.userId &&
          link.challengeId === state.challengeId &&
          link.confirmedByUser === true,
      )
      .map((link) => link.checkInId),
  )
  const migrated =
    old ??
    owned
      .filter((event) => legacyIds.has(event.id))
      .slice(0, required)
      .map((event, index) => ({
        index,
        checkInId: event.id as string,
        manual: true,
      }))
  const used = new Set<string>()
  const slots: HabitSlot[] = Array.from({ length: required }, (_, index) => {
    const previous = migrated.find((slot) => slot.index === index)
    const preserve =
      previous?.manual ||
      state.lcaFinalizedAt ||
      (state.active === false && old !== null)
    const id =
      preserve &&
      previous?.checkInId &&
      owned.some((event) => event.id === previous.checkInId) &&
      !used.has(previous.checkInId)
        ? previous.checkInId
        : null
    if (id) used.add(id)
    return { index, checkInId: id, manual: !!id && !!previous?.manual }
  })
  if (state.lcaFinalizedAt || (state.active === false && old !== null))
    return slots
  const excluded = new Set(state.habitExcludedCheckInIds || [])
  const candidates = owned.filter(
    (event) =>
      !used.has(event.id) &&
      !excluded.has(event.id) &&
      autoEligible(event, state),
  )
  for (const slot of slots)
    if (!slot.checkInId) {
      const event = candidates.shift()
      if (event) {
        slot.checkInId = event.id
        used.add(event.id)
      }
    }
  return slots
}
export function slotCheckInIds(state: any): string[] {
  return [
    ...new Set(
      (parseSlots(state?.habitSlots) || [])
        .map((slot) => slot.checkInId)
        .filter((id): id is string => !!id),
    ),
  ]
}
