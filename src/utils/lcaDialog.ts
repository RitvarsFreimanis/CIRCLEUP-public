import type { TaskLcaRow } from '@/utils/taskLcaStatus'
export interface LcaDialogSelection {
  challengeId: string
  requestId?: string
  task?: TaskLcaRow
  general?: boolean
}
export const LCA_DIALOG_EVENT = 'circleup:open-challenge-lca'
export function openChallengeLca(selection: LcaDialogSelection) {
  window.dispatchEvent(new CustomEvent(LCA_DIALOG_EVENT, { detail: selection }))
}
