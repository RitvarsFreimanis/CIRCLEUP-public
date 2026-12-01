export const BADGES_EARNED_EVENT = 'circleup:badges-earned'

export interface BadgeAward {
    id: string
    userId: string
    badgeCode: string
    dateEarned?: string | null
}

export interface BadgeCelebrationState {
    version: 1
    initializedAt: string
    acknowledgedCodes: string[]
}

export interface BadgeCelebrationsEventDetail {
    codes: string[]
}

export function normalizeBadgeCodes(value: unknown): string[] {
    let parsed = value
    if (typeof value === 'string') {
        try {
            parsed = JSON.parse(value)
        } catch {
            return []
        }
    }
    if (!Array.isArray(parsed)) return []
    return [...new Set(parsed.filter(
        (code): code is string => typeof code === 'string' && code.trim().length > 0,
    ).map((code) => code.trim()))]
}

export function badgeCelebrationStorageKey(userId: string): string {
    return `circleup:badge-celebrations:v1:${userId}`
}

export function readBadgeCelebrationState(userId: string): BadgeCelebrationState | null {
    try {
        const raw = localStorage.getItem(badgeCelebrationStorageKey(userId))
        if (!raw) return null
        const parsed = JSON.parse(raw) as Partial<BadgeCelebrationState> | null
        if (
            !parsed || parsed.version !== 1 ||
            typeof parsed.initializedAt !== 'string' ||
            !Array.isArray(parsed.acknowledgedCodes)
        ) return null
        return {
            version: 1,
            initializedAt: parsed.initializedAt,
            acknowledgedCodes: normalizeBadgeCodes(parsed.acknowledgedCodes),
        }
    } catch {
        return null
    }
}

export function writeBadgeCelebrationState(
    userId: string,
    state: BadgeCelebrationState,
): void {
    try {
        localStorage.setItem(badgeCelebrationStorageKey(userId), JSON.stringify(state))
    } catch {
        // In-memory state still prevents repeats during this app session.
    }
}

export function uniqueBadgeAwards(awards: BadgeAward[]): BadgeAward[] {
    const byCode = new Map<string, BadgeAward>()
    for (const award of awards) {
        if (!award.badgeCode) continue
        const previous = byCode.get(award.badgeCode)
        if (!previous || (award.dateEarned || '') < (previous.dateEarned || '')) {
            byCode.set(award.badgeCode, award)
        }
    }
    return [...byCode.values()].sort((a, b) =>
        (a.dateEarned || '').localeCompare(b.dateEarned || '') ||
        a.badgeCode.localeCompare(b.badgeCode),
    )
}

export function initializeBadgeCelebrationState(
    awards: BadgeAward[],
    mountedAt: number,
    hintedCodes: string[] = [],
): BadgeCelebrationState {
    const hints = new Set(normalizeBadgeCodes(hintedCodes))
    return {
        version: 1,
        initializedAt: new Date(mountedAt).toISOString(),
        // Existing collections are the baseline on first activation. Awards
        // arriving while the app loads remain eligible for congratulations.
        acknowledgedCodes: uniqueBadgeAwards(awards)
            .filter((award) => {
                if (hints.has(award.badgeCode)) return false
                const earnedAt = Date.parse(award.dateEarned || '')
                return !Number.isFinite(earnedAt) || earnedAt < mountedAt
            })
            .map((award) => award.badgeCode),
    }
}

export function getPendingBadgeAwards(
    awards: BadgeAward[],
    state: BadgeCelebrationState,
): BadgeAward[] {
    const acknowledged = new Set(state.acknowledgedCodes)
    return uniqueBadgeAwards(awards).filter((award) => !acknowledged.has(award.badgeCode))
}

export function acknowledgeBadgeCodes(
    state: BadgeCelebrationState,
    codes: string[],
): BadgeCelebrationState {
    return {
        ...state,
        acknowledgedCodes: normalizeBadgeCodes([...state.acknowledgedCodes, ...codes]),
    }
}
