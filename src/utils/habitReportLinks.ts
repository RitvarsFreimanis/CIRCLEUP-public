import {
  parseSlots,
  slotCheckInIds,
} from '../../amplify/shared/habit-slot-policy'
// Slot references define challenge scope. Finalized historical challenges
// retain their original scope without rewriting old reports.
export function reportLinksForChallenge(state: any, event: any, links: any[]) {
  if (!state || event.userId !== state.userId) return false
  if (parseSlots(state.habitSlots))
    return slotCheckInIds(state).includes(event.id)
  const related = links.filter(
    (link) =>
      link.userId === state.userId &&
      link.challengeId === state.challengeId &&
      link.checkInId === event.id,
  )
  if (related.some((link) => link.confirmedByUser === true)) return true
  return (
    !!state.lcaFinalizedAt &&
    state.explicitHabitLinks !== true &&
    (related.length > 0 ||
      (event.habitId === state.selectedHabitId &&
        event.challengeIds?.includes(state.challengeId)))
  )
}
