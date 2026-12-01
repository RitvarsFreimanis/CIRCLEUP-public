import { Link, createFileRoute, useMatches } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'

import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'

type PublicProgress = Schema['PublicUserChallengeProgress']['type']
type Challenge = Schema['Challenge']['type']
type ChallengeParticipant = Schema['ChallengeParticipant']['type']
type UserProfile = Schema['UserProfile']['type']

type ParticipantWithProfile = ChallengeParticipant & {
    profile?: UserProfile | null
}

type ChallengeProgressItem = PublicProgress & {
    challenge?: Challenge | null
    ownerProfile?: UserProfile | null
    participants?: Array<ParticipantWithProfile>
}

type InviteChallengeItem = PublicProgress & {
    challenge?: Challenge | null
    invite?: ChallengeParticipant | null
}

export const Route = createFileRoute('/_authed/profile/view/$id/challenges')({
    component: RouteComponent,
})

function RouteComponent() {
    const { t } = useTranslation(['profile', 'common', 'challenges'])
    const { id } = Route.useParams()
    const matches = useMatches()
    const context = matches[0].context

    const profileUserId = id === '0' ? context.userId : id
    const currentUserId = context.userId
    const isOwnProfile = profileUserId === currentUserId

    const [items, setItems] = useState<Array<ChallengeProgressItem>>([])
    const [loading, setLoading] = useState(true)
    const [selectedItem, setSelectedItem] = useState<ChallengeProgressItem | null>(null)

    const loadChallengeProgress = async () => {
        setLoading(true)

        try {
            const progress = (await listAll(
                amplifyClient.models.PublicUserChallengeProgress.list,
                {
                    filter: {
                        userId: { eq: profileUserId },
                    },
                },
            )) as Array<PublicProgress>

            const { data: ownerProfile } = await amplifyClient.models.UserProfile.get({
                id: profileUserId,
            })

            const withChallenges = await Promise.all(
                progress.map(async (item) => {
                    const { data: challenge } = await amplifyClient.models.Challenge.get({
                        id: item.challengeId,
                    })

                    let participants: Array<ParticipantWithProfile> = []

                    try {
                        const participantRows = (await listAll(
                            amplifyClient.models.ChallengeParticipant.list,
                            {
                                filter: {
                                    userId: { eq: item.userId },
                                    challengeId: { eq: item.challengeId },
                                },
                            },
                        )) as Array<ChallengeParticipant>

                        const acceptedParticipants = participantRows.filter(
                            (participant) => participant.status === 'accepted',
                        )

                        participants = await Promise.all(
                            acceptedParticipants.map(async (participant) => {
                                const { data: profile } =
                                    await amplifyClient.models.UserProfile.get({
                                        id: participant.participantId,
                                    })

                                return {
                                    ...participant,
                                    profile,
                                }
                            }),
                        )
                    } catch (error) {
                        console.warn('Failed to load challenge participants:', error)
                    }

                    return {
                        ...item,
                        challenge,
                        ownerProfile,
                        participants,
                    }
                }),
            )

            setItems(
                withChallenges.sort((a, b) => {
                    const dateA = new Date(a.completedAt || a.startedAt || '').getTime()
                    const dateB = new Date(b.completedAt || b.startedAt || '').getTime()
                    return dateB - dateA
                }),
            )
        } catch (error) {
            console.error('Failed to load public challenge progress:', error)
            setItems([])
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadChallengeProgress()
    }, [profileUserId])

    const ongoing = items.filter((item) => item.active)
    const completed = items.filter((item) => !item.active && item.completedAt)

    return (
        <div className="w-full bg-white px-4 py-6 md:px-12">
            <ChallengeDetailsDialog
                item={selectedItem}
                currentUserId={currentUserId}
                open={!!selectedItem}
                onOpenChange={(open) => {
                    if (!open) setSelectedItem(null)
                }}
                onChanged={loadChallengeProgress}
            />

            <div className="flex flex-col gap-8">
                {!isOwnProfile && (
                    <InviteToMyChallengesSection
                        currentUserId={currentUserId}
                        profileUserId={profileUserId}
                    />
                )}

                {loading ? (
                    <div className="flex justify-center py-10">
                        <LoadingSpinner />
                    </div>
                ) : items.length > 0 ? (
                    <>
                        {ongoing.length > 0 && (
                            <ChallengeSection
                                title={t('challenges:inProgress')}
                                items={ongoing}
                                statusLabel={t('profile:ongoing')}
                                onSelect={setSelectedItem}
                            />
                        )}

                        {completed.length > 0 && (
                            <ChallengeSection
                                title={t('common:completed')}
                                items={completed}
                                statusLabel={t('common:completed')}
                                onSelect={setSelectedItem}
                            />
                        )}
                    </>
                ) : (
                    <div className="rounded-2xl border bg-white p-6 text-center">
                        <Text variant="h4" mobileVariant="h3" className="text-black!">
                            {t('profile:challenges')}
                        </Text>
                        <Text variant="small" className="text-gray-500 mt-2">
                            {t('profile:challengesComingSoon')}
                        </Text>
                    </div>
                )}
            </div>
        </div>
    )
}

function InviteToMyChallengesSection({
    currentUserId,
    profileUserId,
}: {
    currentUserId: string
    profileUserId: string
}) {
    const { t } = useTranslation(['profile'])
    const [items, setItems] = useState<Array<InviteChallengeItem>>([])
    const [loading, setLoading] = useState(true)

    const loadMyChallenges = async () => {
        setLoading(true)

        try {
            const myProgress = (await listAll(
                amplifyClient.models.PublicUserChallengeProgress.list,
                {
                    filter: {
                        userId: { eq: currentUserId },
                        active: { eq: true },
                    },
                },
            )) as Array<PublicProgress>

            const withChallenges = await Promise.all(
                myProgress.map(async (item) => {
                    const [{ data: challenge }, inviteResult] = await Promise.all([
                        amplifyClient.models.Challenge.get({
                            id: item.challengeId,
                        }),
                        amplifyClient.models.ChallengeParticipant.get({
                            userId: currentUserId,
                            challengeId: item.challengeId,
                            participantId: profileUserId,
                        }),
                    ])

                    return {
                        ...item,
                        challenge,
                        invite: inviteResult.data,
                    }
                }),
            )

            setItems(withChallenges)
        } catch (error) {
            console.error('Failed to load my challenges for invite:', error)
            setItems([])
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadMyChallenges()
    }, [currentUserId, profileUserId])

    if (loading) {
        return null
    }

    if (items.length === 0) {
        return null
    }

    return (
        <section className="flex flex-col gap-3">
            <div>
                <Text variant="h4" mobileVariant="h3" className="text-black!">
                    {t('profile:inviteToMyChallenges')}
                </Text>
                <Text variant="small" className="text-gray-500">
                    {t('profile:inviteToMyChallengesDescription')}
                </Text>
            </div>

            <div className="flex flex-col gap-3">
                {items.map((item) => (
                    <InviteChallengeCard
                        key={`${item.userId}-${item.challengeId}`}
                        item={item}
                        currentUserId={currentUserId}
                        profileUserId={profileUserId}
                        onChanged={loadMyChallenges}
                    />
                ))}
            </div>
        </section>
    )
}

function InviteChallengeCard({
    item,
    currentUserId,
    profileUserId,
    onChanged,
}: {
    item: InviteChallengeItem
    currentUserId: string
    profileUserId: string
    onChanged: () => void
}) {
    const { t } = useTranslation(['profile'])
    const [loading, setLoading] = useState(false)

    const invite = async () => {
        setLoading(true)

        try {
            const result = await amplifyClient.mutations.manageChallengeParticipant({
                operation: 'INVITE',
                ownerId: currentUserId,
                challengeId: item.challengeId,
                participantId: profileUserId,
            })

            if (!result.data?.success) {
                throw new Error(result.data?.error || 'Failed to invite')
            }

            toast.success(t('profile:challengeInviteSent'))
            onChanged()
        } catch (error) {
            console.error('Failed to invite user to challenge:', error)
            toast.error(t('profile:somethingWentWrong'))
        } finally {
            setLoading(false)
        }
    }

    const status = item.invite?.status

    return (
        <div className="rounded-2xl border bg-white p-5 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
                <Text variant="ui-label" className="text-black!">
                    {item.challenge?.title || t('profile:challenge')}
                </Text>
                <Text variant="small" className="text-gray-500">
                    {t(`profile:challengeStage${item.stage ?? 0}`)}
                </Text>
            </div>

            {status === 'pending' && (
                <Text variant="small" className="text-gray-500 shrink-0">
                    {t('profile:challengeInvitePending')}
                </Text>
            )}

            {status === 'accepted' && (
                <Text variant="small" className="text-primary! font-medium! shrink-0">
                    {t('profile:joinedChallenge')}
                </Text>
            )}

            {status === 'rejected' && (
                <Text variant="small" className="text-gray-500 shrink-0">
                    {t('profile:challengeInviteRejected')}
                </Text>
            )}

            {!status && (
                <button
                    type="button"
                    onClick={invite}
                    disabled={loading}
                    className="rounded-full bg-primary px-4 py-2 shrink-0 disabled:opacity-60"
                >
                    <Text variant="small" className="text-white! font-medium!">
                        {loading ? t('profile:sendingRequest') : t('profile:invite')}
                    </Text>
                </button>
            )}
        </div>
    )
}

function ChallengeSection({
    title,
    items,
    statusLabel,
    onSelect,
}: {
    title: string
    items: Array<ChallengeProgressItem>
    statusLabel: string
    onSelect: (item: ChallengeProgressItem) => void
}) {
    return (
        <section className="flex flex-col gap-3">
            <Text variant="h4" mobileVariant="h3" className="text-black!">
                {title}
            </Text>

            <div className="flex flex-col gap-3">
                {items.map((item) => (
                    <ChallengeProgressCard
                        key={`${item.userId}-${item.challengeId}`}
                        item={item}
                        statusLabel={statusLabel}
                        onSelect={() => onSelect(item)}
                    />
                ))}
            </div>
        </section>
    )
}

function ChallengeProgressCard({
    item,
    statusLabel,
    onSelect,
}: {
    item: ChallengeProgressItem
    statusLabel: string
    onSelect: () => void
}) {
    const { t } = useTranslation(['profile'])

    const date = item.completedAt || item.startedAt
    const formattedDate = date ? new Date(date).toLocaleDateString('en-GB') : null

    return (
        <button
            type="button"
            onClick={onSelect}
            className="rounded-2xl border bg-white p-5 flex flex-col gap-4 text-left"
        >
            <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                    <Text variant="ui-label" className="text-black!">
                        {item.challenge?.title || t('profile:challenge')}
                    </Text>

                    <Text variant="small" className="text-gray-500">
                        {statusLabel}
                        {formattedDate ? ` · ${formattedDate}` : ''}
                    </Text>
                </div>

                <div className="rounded-full bg-accent px-3 py-1 shrink-0">
                    <Text variant="small" className="text-primary! font-medium!">
                        {t(`profile:challengeStage${item.stage ?? 0}`)}
                    </Text>
                </div>
            </div>
        </button>
    )
}

function ChallengeDetailsDialog({
    item,
    currentUserId,
    open,
    onOpenChange,
    onChanged,
}: {
    item: ChallengeProgressItem | null
    currentUserId: string
    open: boolean
    onOpenChange: (open: boolean) => void
    onChanged: () => void
}) {
    const { t } = useTranslation(['profile'])

    if (!item) return null

    const myParticipantRow = item.participants?.find(
        (participant) => participant.participantId === currentUserId,
    )

    const canRequestToJoin =
        item.userId !== currentUserId && item.active && !myParticipantRow

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="p-6 flex flex-col gap-5">
                <DialogTitle>{item.challenge?.title || t('profile:challenge')}</DialogTitle>

                <div className="rounded-full bg-accent px-3 py-1 w-fit">
                    <Text variant="small" className="text-primary! font-medium!">
                        {t(`profile:challengeStage${item.stage ?? 0}`)}
                    </Text>
                </div>

                <ParticipantList item={item} />

                {canRequestToJoin && (
                    <RequestJoinButton
                        item={item}
                        currentUserId={currentUserId}
                        onChanged={onChanged}
                    />
                )}
            </DialogContent>
        </Dialog>
    )
}

function ParticipantList({ item }: { item: ChallengeProgressItem }) {
    const { t } = useTranslation(['profile'])

    const acceptedParticipants =
        item.participants?.filter((participant) => participant.status === 'accepted') ||
        []

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
                <Text variant="small" className="text-gray-500">
                    {t('profile:owner')}
                </Text>

                <ProfileRow
                    userId={item.userId}
                    name={item.ownerProfile?.name}
                    isOwner
                />
            </div>

            <div className="flex flex-col gap-2">
                <Text variant="small" className="text-gray-500">
                    {t('profile:participants')}
                </Text>

                {acceptedParticipants.length > 0 ? (
                    acceptedParticipants.map((participant) => (
                        <ProfileRow
                            key={participant.participantId}
                            userId={participant.participantId}
                            name={participant.profile?.name}
                        />
                    ))
                ) : (
                    <Text variant="small" className="text-gray-500">
                        {t('profile:noParticipantsYet')}
                    </Text>
                )}
            </div>
        </div>
    )
}

function ProfileRow({
    userId,
    name,
    isOwner = false,
}: {
    userId: string
    name?: string | null
    isOwner?: boolean
}) {
    const initials = name?.slice(0, 1)?.toUpperCase() || '?'

    return (
        <Link
            to="/profile/view/$id"
            params={{ id: userId }}
            className="flex items-center gap-3 rounded-2xl border bg-white p-3"
        >
            <div className="size-10 rounded-full bg-accent flex items-center justify-center shrink-0">
                <Text variant="small" className="text-primary! font-medium!">
                    {isOwner ? '★' : initials}
                </Text>
            </div>

            <Text variant="small" className="text-black! font-medium!">
                {name || userId}
            </Text>
        </Link>
    )
}

function RequestJoinButton({
    item,
    currentUserId,
    onChanged,
}: {
    item: ChallengeProgressItem
    currentUserId: string
    onChanged: () => void
}) {
    const { t } = useTranslation(['profile'])
    const [loading, setLoading] = useState(false)

    const requestJoin = async () => {
        setLoading(true)

        try {
            const result = await amplifyClient.mutations.manageChallengeParticipant({
                operation: 'REQUEST_JOIN',
                ownerId: item.userId,
                challengeId: item.challengeId,
                participantId: currentUserId,
            })

            if (!result.data?.success) {
                throw new Error(result.data?.error || 'Failed to request join')
            }

            toast.success(t('profile:challengeJoinRequestSent'))
            onChanged()
        } catch (error) {
            console.error('Failed to request joining challenge:', error)
            toast.error(t('profile:somethingWentWrong'))
        } finally {
            setLoading(false)
        }
    }

    return (
        <button
            type="button"
            onClick={requestJoin}
            disabled={loading}
            className="rounded-full bg-primary px-4 py-2 w-fit disabled:opacity-60"
        >
            <Text variant="small" className="text-white! font-medium!">
                {loading
                    ? t('profile:sendingRequest')
                    : t('profile:requestToJoinChallenge')}
            </Text>
        </button>
    )
}