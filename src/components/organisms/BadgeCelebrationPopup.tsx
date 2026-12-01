import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Award } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/atoms/Button'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { Text } from '@/components/atoms/Text'
import { BADGE_DEFINITIONS } from '@/constants/badges'
import { amplifyClient } from '@/utils/amplifyClient'
import {
    BADGES_EARNED_EVENT,
    acknowledgeBadgeCodes,
    badgeCelebrationStorageKey,
    getPendingBadgeAwards,
    initializeBadgeCelebrationState,
    normalizeBadgeCodes,
    readBadgeCelebrationState,
    writeBadgeCelebrationState,
} from '@/utils/badgeCelebrations'
import type {
    BadgeAward,
    BadgeCelebrationsEventDetail,
    BadgeCelebrationState,
} from '@/utils/badgeCelebrations'

const badgeCatalog = Object.fromEntries(
    BADGE_DEFINITIONS.flatMap((family) => family.tiers.map((tier) => [
        tier.tierCode,
        { ...tier, familyName: family.familyName },
    ])),
)

function hasOtherOpenDialog(): boolean {
    return [...document.querySelectorAll<HTMLElement>(
        '[role="dialog"], [role="alertdialog"]',
    )].some((element) =>
        !element.closest('[data-circleup-badge-celebration]') &&
        element.getAttribute('data-state') !== 'closed' &&
        !element.hidden,
    )
}

interface BadgeCelebrationPopupProps {
    userId: string
}

export function BadgeCelebrationPopup({ userId }: BadgeCelebrationPopupProps) {
    const router = useRouter()
    const queryClient = useQueryClient()
    const { t } = useTranslation(['profile', 'common'])
    const mountedAt = useRef(Date.now())
    const hintedCodes = useRef(new Set<string>())
    const [state, setState] = useState<BadgeCelebrationState | null>(
        () => readBadgeCelebrationState(userId),
    )
    const [anotherDialogOpen, setAnotherDialogOpen] = useState(false)
    const [navigating, setNavigating] = useState(false)

    const awardsQuery = useQuery<BadgeAward[]>({
        queryKey: ['badge-celebrations', userId],
        enabled: !!userId,
        staleTime: 10_000,
        refetchOnMount: 'always',
        refetchOnWindowFocus: true,
        refetchInterval: 60_000,
        refetchIntervalInBackground: false,
        queryFn: async () => {
            const awards: BadgeAward[] = []
            let nextToken: string | undefined
            do {
                const result = await amplifyClient.models.UserBadges.list({
                    filter: { userId: { eq: userId } },
                    limit: 250,
                    nextToken,
                })
                if (result.errors?.length) throw new Error(result.errors[0].message)
                awards.push(...(result.data || []))
                nextToken = result.nextToken || undefined
            } while (nextToken)
            return awards.filter((award) => award.userId === userId)
        },
    })
    const { refetch } = awardsQuery

    useEffect(() => {
        let retryTimer: ReturnType<typeof setTimeout> | undefined
        const refresh = () => {
            void queryClient.invalidateQueries({ queryKey: ['user-badges', userId] })
            void refetch()
        }
        const refreshAfterAward = () => {
            refresh()
            clearTimeout(retryTimer)
            // DynamoDB list reads can briefly lag behind an award event.
            retryTimer = setTimeout(() => { void refetch() }, 1500)
        }
        const onEarned = (event: Event) => {
            const detail = (event as CustomEvent<BadgeCelebrationsEventDetail>).detail
            const codes = normalizeBadgeCodes(detail?.codes)
            if (codes.length === 0) return
            codes.forEach((code) => hintedCodes.current.add(code))
            event.preventDefault()
            refreshAfterAward()
        }
        const onReturn = () => {
            if (document.visibilityState !== 'visible') return
            const saved = readBadgeCelebrationState(userId)
            if (saved) setState(saved)
            refresh()
        }
        const onStorage = (event: StorageEvent) => {
            if (event.key !== null && event.key !== badgeCelebrationStorageKey(userId)) return
            const saved = readBadgeCelebrationState(userId)
            if (saved) setState(saved)
        }

        window.addEventListener(BADGES_EARNED_EVENT, onEarned)
        window.addEventListener('focus', onReturn)
        window.addEventListener('pageshow', onReturn)
        window.addEventListener('storage', onStorage)
        document.addEventListener('visibilitychange', onReturn)

        // Catch awards made elsewhere (for example, bookmarks received).
        const subscription = amplifyClient.models.UserBadges.onCreate({
            filter: { userId: { eq: userId } },
        }).subscribe({
            next: (award) => {
                if (award.userId !== userId) return
                hintedCodes.current.add(award.badgeCode)
                refreshAfterAward()
            },
            error: (error: unknown) => {
                // Visible-page polling and focus refresh remain available.
                console.warn('Badge subscription unavailable:', error)
            },
        })

        return () => {
            clearTimeout(retryTimer)
            subscription.unsubscribe()
            window.removeEventListener(BADGES_EARNED_EVENT, onEarned)
            window.removeEventListener('focus', onReturn)
            window.removeEventListener('pageshow', onReturn)
            window.removeEventListener('storage', onStorage)
            document.removeEventListener('visibilitychange', onReturn)
        }
    }, [queryClient, refetch, userId])

    useEffect(() => {
        if (state || !awardsQuery.isSuccess || !awardsQuery.data) return
        const saved = readBadgeCelebrationState(userId)
        const initial = saved ?? initializeBadgeCelebrationState(
            awardsQuery.data,
            mountedAt.current,
            [...hintedCodes.current],
        )
        writeBadgeCelebrationState(userId, initial)
        setState(initial)
    }, [awardsQuery.data, awardsQuery.isSuccess, state, userId])

    useEffect(() => {
        let frame: number | null = null
        const update = () => {
            frame = null
            setAnotherDialogOpen(hasOtherOpenDialog())
        }
        const observer = new MutationObserver(() => {
            if (frame === null) frame = requestAnimationFrame(update)
        })
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['data-state', 'hidden'],
        })
        update()
        return () => {
            observer.disconnect()
            if (frame !== null) cancelAnimationFrame(frame)
        }
    }, [])

    const pending = useMemo(() => state
        ? getPendingBadgeAwards(awardsQuery.data || [], state)
        : [], [awardsQuery.data, state])
    const nextBadge = pending[0]
    const pendingCodes = pending.map((award) => award.badgeCode).join('|')

    useEffect(() => {
        if (!pendingCodes) return
        void queryClient.invalidateQueries({ queryKey: ['user-badges', userId] })
    }, [pendingCodes, queryClient, userId])

    const acknowledge = (codes: string[]) => {
        if (!state) return
        const saved = readBadgeCelebrationState(userId)
        const latest = saved
            ? acknowledgeBadgeCodes(state, saved.acknowledgedCodes)
            : state
        const updated = acknowledgeBadgeCodes(latest, codes)
        writeBadgeCelebrationState(userId, updated)
        setState(updated)
    }

    const viewBadges = async () => {
        if (navigating) return
        setNavigating(true)
        const codesOnDisplay = pending.map((award) => award.badgeCode)
        try {
            await router.navigate({ to: '/profile/badges' })
            // The collection page displays all badges, so acknowledge the queue.
            acknowledge(codesOnDisplay)
        } catch (error) {
            console.error('Could not open badges:', error)
            toast.error(t('profile:badgePopup.openFailed', {
                defaultValue: 'Could not open your badges. Please try again.',
            }))
        } finally {
            setNavigating(false)
        }
    }

    if (!nextBadge) return null

    return (
        <BadgeCongratulationsDialog
            key={nextBadge.badgeCode}
            badge={nextBadge}
            open={!anotherDialogOpen}
            busy={navigating}
            onDismiss={() => acknowledge([nextBadge.badgeCode])}
            onViewBadges={() => { void viewBadges() }}
        />
    )
}

function BadgeCongratulationsDialog({
    badge,
    open,
    busy,
    onDismiss,
    onViewBadges,
}: {
    badge: BadgeAward
    open: boolean
    busy: boolean
    onDismiss: () => void
    onViewBadges: () => void
}) {
    const { t } = useTranslation(['profile', 'common'])
    const [imageFailed, setImageFailed] = useState(false)
    const definition = badgeCatalog[badge.badgeCode]
    const badgeName = definition
        ? t(definition.tierName, { ns: 'profile' })
        : badge.badgeCode

    return (
        <Dialog
            open={open}
            onOpenChange={(isOpen) => {
                if (!isOpen && !busy) onDismiss()
            }}
        >
            <DialogContent
                data-circleup-badge-celebration="true"
                showCloseButton={!busy}
                className="flex max-w-[460px] flex-col items-center gap-5 rounded-3xl px-6 py-8 text-center"
            >
                <div className="flex size-32 items-center justify-center overflow-hidden rounded-full bg-[#E8F6F0] sm:size-40">
                    {definition?.image && !imageFailed ? (
                        <img
                            src={definition.image}
                            alt={badgeName}
                            className="size-full object-contain"
                            onError={() => setImageFailed(true)}
                        />
                    ) : (
                        <Award className="size-20 text-[#007C73]" aria-hidden="true" />
                    )}
                </div>

                <span className="rounded-full bg-[#FFF3A6] px-6 py-2 text-sm font-semibold text-black">
                    {t('profile:newBadgeEarned', { defaultValue: 'New badge earned' })}
                </span>

                <DialogTitle className="text-center text-2xl font-bold">
                    {t('profile:badgePopup.congratulations', { defaultValue: 'Congratulations!' })}
                </DialogTitle>

                <Text className="font-bold! text-black! text-center">
                    {badgeName}
                </Text>
                <Text className="text-center">
                    {t('profile:badgePopup.description', {
                        defaultValue: 'Your effort is making a difference. Your new badge is now on your profile.',
                    })}
                </Text>
                {definition?.description && (
                    <Text variant="small" className="text-center text-gray-500">
                        {t(definition.description, { ns: 'profile' })}
                    </Text>
                )}

                <div className="mt-2 flex w-full flex-col gap-3">
                    <Button type="button" disabled={busy} className="w-full" onClick={onDismiss}>
                        {t('profile:badgePopup.keepGoing', { defaultValue: 'Keep going' })}
                    </Button>
                    <button
                        type="button"
                        disabled={busy}
                        className="rounded-xl px-4 py-3 font-medium text-[#007C73] hover:underline disabled:opacity-50"
                        onClick={onViewBadges}
                    >
                        {t('profile:badgePopup.viewBadges', { defaultValue: 'View my badges' })}
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
