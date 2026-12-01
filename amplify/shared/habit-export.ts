import { parseSlots, requiredHabitOccurrences } from './habit-slot-policy'

function entriesOf(value: unknown): any[] {
  if (value == null || value === '') return []
  const parsed = typeof value === 'string' ? JSON.parse(value) : value
  if (!Array.isArray(parsed))
    throw new Error('Invalid stored habit savings entries')
  return parsed
}

function legacyIncludes(state: any, event: any, links: any[]) {
  if (
    links.some(
      (link) =>
        link.challengeId === state.challengeId &&
        link.checkInId === event.id &&
        link.confirmedByUser === true,
    )
  )
    return true
  return (
    !!state.lcaFinalizedAt &&
    state.explicitHabitLinks !== true &&
    (links.some(
      (link) =>
        link.challengeId === state.challengeId && link.checkInId === event.id,
    ) ||
      (event.habitId === state.selectedHabitId &&
        event.challengeIds?.includes(state.challengeId)))
  )
}

/** Read-only projection. Check-in IDs define report identity across challenges. */
export function buildHabitExport(
  userId: string,
  challenges: any[],
  events: any[],
  allLinks: any[],
  habitTitles: Record<string, string>,
  requirements: Map<string, number>,
) {
  const links = allLinks.filter((link) => link.userId === userId)
  const habitCheckIns = [
    ...new Map(
      events
        .filter((event) => event.userId === userId)
        .map((event) => [event.id, event]),
    ).values(),
  ]
    .sort(
      (a, b) =>
        Date.parse(b.occurredAt) - Date.parse(a.occurredAt) ||
        a.id.localeCompare(b.id),
    )
    .map((event) => {
      const savingsEntries = entriesOf(event.savingsEntries).map((entry) => ({
        ...entry,
        domain: entry.domain || event.savingsDomain || '',
      }))
      const savingsStatus = event.savingsStatus || 'UNREPORTED'
      return {
        ...event,
        habitTitle: habitTitles[event.habitId] ?? null,
        savingsStatus,
        savingsEntries,
        savingsCo2Kg:
          savingsStatus === 'NONE'
            ? 0
            : savingsStatus === 'REPORTED'
              ? savingsEntries.reduce(
                  (sum, entry) => sum + (Number(entry.co2) || 0),
                  0,
                )
              : null,
        includedChallengeIds: [] as string[],
      }
    })
  const byId = new Map(habitCheckIns.map((event) => [event.id, event]))
  const challengeHabitOccurrences: any[] = []
  const challengeData = challenges
    .filter((state) => state.userId === userId)
    .map((state) => {
      if (!state.selectedHabitId) return state
      const storedSlots = parseSlots(state.habitSlots)
      const legacy = storedSlots === null
      const configured = requirements.has(state.challengeId)
        ? requiredHabitOccurrences(requirements.get(state.challengeId))
        : null
      const selected = legacy
        ? habitCheckIns.filter((event) => legacyIncludes(state, event, links))
        : []
      // Keep saved/finalized slot scope. Exporting must never assign/reassign events.
      const required = storedSlots?.length || configured
      const slots = storedSlots?.length
        ? storedSlots
        : legacy
          ? selected.map((event, index) => ({
              index,
              checkInId: event.id,
              manual: true,
            }))
          : []
      const rows = [...slots]
      for (let index = 0; index < (required || 0); index++)
        if (!rows.some((slot) => slot.index === index))
          rows.push({ index, checkInId: null, manual: false })
      const seen = new Set<string>()
      const includedIds: string[] = []
      let habitCo2Kg = 0
      for (const slot of rows.sort((a, b) => a.index - b.index)) {
        const report = slot.checkInId ? byId.get(slot.checkInId) : undefined
        const duplicate = !!slot.checkInId && seen.has(slot.checkInId)
        if (slot.checkInId) seen.add(slot.checkInId)
        const included = !!report && !duplicate
        if (included) {
          includedIds.push(report.id)
          habitCo2Kg += report.savingsCo2Kg || 0
          if (!report.includedChallengeIds.includes(state.challengeId))
            report.includedChallengeIds.push(state.challengeId)
        }
        challengeHabitOccurrences.push({
          challengeId: state.challengeId,
          challengeTitle: state.challengeTitle ?? null,
          challengeAdminTitle: state.challengeAdminTitle ?? null,
          habitId: state.selectedHabitId,
          habitTitle: habitTitles[state.selectedHabitId] ?? null,
          occurrenceNumber: slot.index + 1,
          requiredCompletions: required,
          checkInId: slot.checkInId || null,
          occurredAt: report?.occurredAt ?? null,
          included,
          manual: slot.manual,
          scope: legacy ? 'LEGACY' : 'SLOTS',
          savingsStatus: duplicate
            ? 'DUPLICATE_REFERENCE'
            : slot.checkInId && !report
              ? 'MISSING_CHECK_IN'
              : report?.savingsStatus || 'NOT_COMPLETED',
          savingsCo2Kg: included ? report.savingsCo2Kg : null,
          savingsEntries: included ? report.savingsEntries : [],
          savingsVersion: report?.savingsVersion ?? null,
          isContextCopy: true,
        })
      }
      return {
        ...state,
        habitRequiredCompletions: required,
        habitCompletedOccurrences: includedIds.length,
        habitCheckInIds: includedIds,
        habitCo2Kg,
        habitScope: legacy ? 'LEGACY' : 'SLOTS',
      }
    })
  const habitLcaEntries = habitCheckIns.flatMap((event) =>
    event.savingsEntries.map((entry: any, index: number) => ({
      ...entry,
      sourceKey: JSON.stringify([userId, event.id, index]),
      checkInId: event.id,
      habitId: event.habitId,
      habitTitle: event.habitTitle,
      occurredAt: event.occurredAt,
      savingsStatus: event.savingsStatus,
      savingsVersion: event.savingsVersion ?? 0,
      includedChallengeIds: event.includedChallengeIds,
      entryIndex: index + 1,
      isContextCopy: false,
    })),
  )
  return {
    challengeData,
    challengeHabitOccurrences,
    habitCheckIns,
    habitLcaEntries,
  }
}
