import {
  parseSlots,
  requiredHabitOccurrences,
  slotCheckInIds,
} from '../../amplify/shared/habit-slot-policy'
import { reportLinksForChallenge } from './habitReportLinks'

// A challenge target comes from its ChallengeHabit relation. The generic habit
// milestone and the user's lifetime total do not define challenge progress.
export function challengeHabitProgress(
  state: any,
  required: unknown,
  checkIns: any[] = [],
  links: any[] = [],
) {
  const slots = parseSlots(state.habitSlots)
  const requiredOccurrences =
    state.lcaFinalizedAt && slots?.length
      ? slots.length
      : requiredHabitOccurrences(required)
  const included = slots
    ? slotCheckInIds(state)
    : [
        ...new Set(
          checkIns
            .filter((event) => reportLinksForChallenge(state, event, links))
            .map((event) => event.id),
        ),
      ]
  return {
    requiredOccurrences,
    completedOccurrences: Math.min(requiredOccurrences, included.length),
  }
}
