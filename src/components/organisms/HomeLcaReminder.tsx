import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { Schema } from 'amplify/data/resource'

import { LcaPopup } from '@/components/organisms/LcaPopup'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import { safeJsonParse } from '@/utils/utils'

interface LcaRequest {
    id: string
    nodeId: string
    context: 'task' | 'completion'
    createdAt: string
}

interface ReminderItem extends LcaRequest {
    userId: string
    challengeId: string
    challengeTitle: string
    legacy: boolean
}

interface HomeLcaReminderProps {
    userId: string
    country: string
}

const REMINDER_DELAY = 4 * 60 * 60 * 1000

function requestStorageKey(item: ReminderItem) {
    return `circleup:lca-snooze:${item.userId}:${item.challengeId}:${item.id}`
}

function homeStorageKey(userId: string) {
    return `circleup:lca-home-snooze:${userId}`
}

function isDue(key: string) {
    try {
        const until = Number(localStorage.getItem(key) || '0')
        return !Number.isFinite(until) || Date.now() >= until
    } catch {
        return true
    }
}

function snooze(key: string) {
    try {
        localStorage.setItem(key, String(Date.now() + REMINDER_DELAY))
    } catch {
        // The component still limits reminders for this mounted page.
    }
}

export function HomeLcaReminder({ userId, country }: HomeLcaReminderProps) {
    const router = useRouter()
    const { t } = useTranslation('forms')
    const [selected, setSelected] = useState<ReminderItem | null>(null)
    const [busy, setBusy] = useState(false)
    const shownForUser = useRef<{ userId: string; until: number } | null>(null)

    const { data: items = [], isFetching, refetch } = useQuery({
        queryKey: ['homeLcaReminders', userId],
        enabled: !!userId,
        staleTime: 30_000,
        refetchOnMount: 'always',
        refetchOnWindowFocus: true,
        queryFn: async (): Promise<ReminderItem[]> => {
            // Include inactive/completed challenges: savings can still be recorded.
            const records = (await listAll(
                amplifyClient.models.UserChallengeData.list,
                { filter: { userId: { eq: userId } } },
            )) as Array<Schema['UserChallengeData']['type']>

            const requests: Array<LcaRequest & { challengeId: string; legacy: boolean }> = []
            for (const record of records) {
                const parsed = safeJsonParse<unknown>(record.deferredLcaRequests, [])
                if (!Array.isArray(parsed)) {
                    throw new Error('Invalid outstanding LCA requests')
                }
                for (const value of parsed) {
                    const request = value as Partial<LcaRequest> | null
                    if (
                        !request || typeof request.id !== 'string' ||
                        typeof request.nodeId !== 'string' ||
                        typeof request.createdAt !== 'string' ||
                        (request.context !== 'task' && request.context !== 'completion')
                    ) {
                        throw new Error('Invalid outstanding LCA request')
                    }
                    requests.push({
                        id: request.id,
                        nodeId: request.nodeId,
                        context: request.context,
                        createdAt: request.createdAt,
                        challengeId: record.challengeId,
                        legacy: false,
                    })
                }

                // Older records may still use the original blocking pendingLca flag.
                // Their form keeps its existing submission/progression behaviour.
                if (record.pendingLca) {
                    const context = record.pendingLcaContext || 'task'
                    requests.push({
                        id: `legacy:${context}:${record.currentNodeId}`,
                        nodeId: record.currentNodeId,
                        context,
                        createdAt: record.completedAt || record.startedAt || '',
                        challengeId: record.challengeId,
                        legacy: true,
                    })
                }
            }

            const titles = new Map<string, string>()
            const challengeIds = [...new Set(requests.map((request) => request.challengeId))]
            for (let offset = 0; offset < challengeIds.length; offset += 10) {
                await Promise.all(challengeIds.slice(offset, offset + 10).map(async (id) => {
                    const result = await amplifyClient.models.Challenge.get({ id })
                    if (result.errors?.length) {
                        throw new Error(result.errors[0].message)
                    }
                    if (result.data) titles.set(id, result.data.title)
                }))
            }

            return requests
                .filter((request) => titles.has(request.challengeId))
                .map((request) => ({
                    ...request,
                    userId,
                    challengeTitle: titles.get(request.challengeId)!,
                }))
                .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        },
    })

    useEffect(() => {
        const onReturn = () => {
            if (document.visibilityState === 'visible') void refetch()
        }
        window.addEventListener('pageshow', onReturn)
        window.addEventListener('focus', onReturn)
        document.addEventListener('visibilitychange', onReturn)
        return () => {
            window.removeEventListener('pageshow', onReturn)
            window.removeEventListener('focus', onReturn)
            document.removeEventListener('visibilitychange', onReturn)
        }
    }, [refetch])

    useEffect(() => {
        if (selected && selected.userId !== userId) {
            setSelected(null)
            return
        }
        if (!userId || isFetching || selected || busy) return
        // The in-memory cooldown also works when browser storage is unavailable.
        if (
            (shownForUser.current?.userId === userId &&
                Date.now() < shownForUser.current.until) ||
            !isDue(homeStorageKey(userId))
        ) return

        const next = items.find((item) => isDue(requestStorageKey(item)))
        if (!next) return
        shownForUser.current = { userId, until: Date.now() + REMINDER_DELAY }
        snooze(homeStorageKey(userId))
        setSelected(next)
    }, [items, isFetching, selected, busy, userId])

    useEffect(() => {
        if (!isFetching && selected && !items.some(
            (item) => item.challengeId === selected.challengeId && item.id === selected.id,
        )) {
            setSelected(null)
        }
    }, [items, isFetching, selected])

    const dismiss = (item: ReminderItem) => {
        snooze(requestStorageKey(item))
        snooze(homeStorageKey(item.userId))
        setSelected(null)
    }

    const recordSavings = async () => {
        if (!selected || busy) return
        const item = selected
        setBusy(true)
        try {
            await router.navigate({
                to: '/challenges/$id/lca',
                params: { id: item.challengeId },
                search: {
                    context: item.context,
                    ...(item.legacy ? {} : { lcaRequestId: item.id }),
                },
            })
            dismiss(item)
        } catch (error) {
            console.error('Failed to open outstanding LCA:', error)
            toast.error(t('lcaPopup.openFailed', {
                defaultValue: 'Could not open the savings form. Please try again.',
            }))
        } finally {
            setBusy(false)
        }
    }

    const respond = async (noSavings: boolean) => {
        if (!selected || busy) return
        const item = selected
        setBusy(true)
        try {
            // Legacy deferral simply keeps its existing pending flag intact.
            if (!item.legacy || noSavings) {
                let existingEntries: unknown[] = []
                if (item.legacy) {
                    const result = await amplifyClient.models.UserChallengeData.get({
                        userId,
                        challengeId: item.challengeId,
                    })
                    if (result.errors?.length || !result.data?.pendingLca) {
                        throw new Error('LCA request no longer exists; please refresh')
                    }
                    const parsed = safeJsonParse<unknown>(result.data.lcaResponses, [])
                    if (!Array.isArray(parsed)) throw new Error('Invalid existing LCA entries')
                    existingEntries = parsed
                }
                const result = await amplifyClient.mutations.progressChallenge({
                    challengeId: item.challengeId,
                    actionType: item.legacy
                        ? 'LCA_SUBMIT'
                        : noSavings ? 'RESOLVE_LCA_NO_SAVINGS' : 'DEFER_PENDING_LCA',
                    actionData: JSON.stringify(item.legacy
                        ? { entries: existingEntries, saveOnly: false }
                        : { lcaRequestId: item.id }),
                    country,
                })
                if (result.errors?.length || !result.data?.success) {
                    throw new Error(result.errors?.[0]?.message || result.data?.error || 'Could not update LCA request')
                }
            }
            dismiss(item)
            await refetch()
        } catch (error) {
            console.error('Failed to update outstanding LCA:', error)
            toast.error(t('lcaPopup.updateFailed', {
                defaultValue: 'Could not save your choice. Please try again.',
            }))
        } finally {
            setBusy(false)
        }
    }

    if (!selected || selected.userId !== userId) return null

    return (
        <LcaPopup
            isOpen
            challengeTitle={selected.challengeTitle}
            isCompletion={selected.context === 'completion'}
            isBusy={busy}
            onRecordSavings={() => { void recordSavings() }}
            onNoSavings={undefined}
            onRemindLater={() => { void respond(false) }}
        />
    )
}
