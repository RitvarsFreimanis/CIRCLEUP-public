import {
  lcaRequests,
  resolvedLcaIds,
} from '../functions/progress-challenge/completion-actions'
import { safeJsonParse } from '../functions/progress-challenge/utils'

// Merge against the strongly-read record inside the totals transaction. Editing
// one task must retain other task reports and legacy, unassigned challenge rows.
export function mergeChallengeSavings(
  state: any,
  entries: any[],
  scope?: string,
  generalOnly = false,
) {
  const previous = safeJsonParse<any[]>(state.lcaResponses, [])
  if (!Array.isArray(previous))
    throw new Error('Invalid stored challenge savings')
  if (scope) {
    if (
      !lcaRequests(state).some((request) => request.id === scope) &&
      !resolvedLcaIds(state).includes(scope)
    )
      throw new Error('Task LCA request not found')
    return [
      ...previous.filter((entry) => entry.sourceRequestId !== scope),
      ...entries.map((entry) => ({ ...entry, sourceRequestId: scope })),
    ]
  }
  return generalOnly
    ? [...previous.filter((entry) => entry.sourceRequestId), ...entries]
    : entries
}
