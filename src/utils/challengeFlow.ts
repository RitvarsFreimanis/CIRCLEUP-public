import type { NodeTransitions } from '@/types/challenge'

// UI hints only. progressChallenge remains the authority for every transition.
export function changesStage(transitions: NodeTransitions, stage: number) {
  const possible = transitions.filter(transition => transition.condition.type !== 'never')
  return possible.length > 0 && possible.every(transition =>
    typeof transition.setStage === 'number' && transition.setStage > stage)
}

export function isChallengeFocusRoute(path: string) {
  return ['/nodes/quiz', '/nodes/diagnostic', '/nodes/commitment',
    '/narrative', '/story-prompt'].some(suffix => path.replace(/\/+$/, '').endsWith(suffix))
}

export function clearChallengeReminderCooldown(userId: string, challengeId: string) {
  try {
    const prefix = `circleup:lca-snooze:${userId}:${challengeId}:`
    Object.keys(localStorage).filter(key => key.startsWith(prefix)).forEach(key => localStorage.removeItem(key))
    localStorage.removeItem(`progress-${challengeId}`)
  } catch { /* Testing can continue with browser storage disabled. */ }
}
