interface ChallengeSchedule {
  startTime?: string | null
  endTime?: string | null
  isVisible?: boolean | null
}

export function challengeWindow(
  challenge: ChallengeSchedule,
  now: number,
): 'open' | 'upcoming' | 'archived' | 'invalid' {
  const start = challenge.startTime ? Date.parse(challenge.startTime) : -Infinity
  const end = challenge.endTime ? Date.parse(challenge.endTime) : Infinity

  if (Number.isNaN(start) || Number.isNaN(end) || start > end) return 'invalid'
  if (now < start) return 'upcoming'
  if (now > end) return 'archived'
  return 'open'
}

export function canStartChallenge(
  challenge: ChallengeSchedule,
  { now = Date.now(), fromArchive = false, isAdmin = false } = {},
): boolean {
  if (challenge.isVisible === false) return false

  const window = challengeWindow(challenge, now)
  return fromArchive
    ? window === 'archived'
    : window === 'open' || (isAdmin && window === 'upcoming')
}
