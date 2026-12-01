import { Link, createFileRoute, useMatches, useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useImages } from '@/hooks/useImages'

import type { Schema } from 'amplify/data/resource'

import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Icon } from '@/components/atoms/Icon'
import { Text } from '@/components/atoms/Text'
import { ClearBg } from '@/components/organisms/ClearBg'
import { GradientBg } from '@/components/organisms/GradientBg'
import { Header } from '@/components/organisms/Header'
import { useChallenges } from '@/hooks/useChallenges'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import { challengeWindow } from '@/utils/challengePanel'
import ShareIcon from '@/assets/icons/share.svg?react'


type Challenge = Schema['Challenge']['type']
type UserChallengeData = Schema['UserChallengeData']['type']
type ChallengeParticipant = Schema['ChallengeParticipant']['type']
type UserProfile = Schema['UserProfile']['type']

type ChallengeWithUserData = Omit<Challenge, 'userChallengeData'> & {
  userChallengeData: Array<UserChallengeData>
}

type ParticipantWithProfile = ChallengeParticipant & {
  profile?: UserProfile | null
}

type MemberChallengeItem = ChallengeParticipant & {
  challenge?: Challenge | null
  ownerProfile?: UserProfile | null
  participantProfile?: UserProfile | null
  participants?: Array<ParticipantWithProfile>
}

type MemberChallengeMode =
  | 'inviteToMe'
  | 'myRequestWaiting'
  | 'requestToMe'
  | 'joined'

export const Route = createFileRoute('/_authed/challenges/choose/$category')({
  component: RouteComponent,
})

function RouteComponent() {

  const { t } = useTranslation(['challenges', 'common', 'profile'])
  const { category } = Route.useParams()
  const matches = useMatches()
  const { userCountry, userId, isAdmin } = matches[0].context

  const capitalizedCategory = category
    ? category.charAt(0).toUpperCase() + category.slice(1)
    : ''

  const { data: challengesData, isLoading } = useChallenges({
    filter: { category: capitalizedCategory },
    userCountry: userCountry || '',
  })

  const [challenges, setChallenges] = useState<Array<ChallengeWithUserData>>([])
  const [currentUserProfile, setCurrentUserProfile] = useState<UserProfile | null>(null)
  const [pendingInviteChallenges, setPendingInviteChallenges] = useState<
    Array<MemberChallengeItem>
  >([])

  const [pendingRequestChallenges, setPendingRequestChallenges] = useState<
    Array<MemberChallengeItem>
  >([])

  const [ownedJoinRequests, setOwnedJoinRequests] = useState<
    Array<MemberChallengeItem>
  >([])

  const [joinedMemberChallenges, setJoinedMemberChallenges] = useState<
    Array<MemberChallengeItem>
  >([])

  const [ownedAcceptedParticipants, setOwnedAcceptedParticipants] = useState<
    Record<string, Array<ParticipantWithProfile>>
  >({})

  const [loading, setLoading] = useState(true)
  const [memberLoading, setMemberLoading] = useState(true)

  const loadParticipantsForOwnerChallenge = async (
    ownerId: string,
    challengeId: string,
  ) => {
    const participantRowsForOwnerChallenge = (await listAll(
      amplifyClient.models.ChallengeParticipant.list,
      {
        filter: {
          userId: { eq: ownerId },
          challengeId: { eq: challengeId },
        },
      },
    )) as Array<ChallengeParticipant>

    const acceptedParticipants = participantRowsForOwnerChallenge.filter(
      (participant) => participant.status === 'accepted',
    )

    return Promise.all(
      acceptedParticipants.map(async (participant) => {
        const { data: profile } = await amplifyClient.models.UserProfile.get({
          id: participant.participantId,
        })

        return {
          ...participant,
          profile,
        }
      }),
    )
  }

  const enrichParticipantRow = async (
    row: ChallengeParticipant,
  ): Promise<MemberChallengeItem | null> => {
    const [{ data: challenge }, { data: ownerProfile }, { data: participantProfile }] =
      await Promise.all([
        amplifyClient.models.Challenge.get({
          id: row.challengeId,
        }),
        amplifyClient.models.UserProfile.get({
          id: row.userId,
        }),
        amplifyClient.models.UserProfile.get({
          id: row.participantId,
        }),
      ])

    if (challenge?.category !== capitalizedCategory) {
      return null
    }

    let participants: Array<ParticipantWithProfile> = []

    try {
      participants = await loadParticipantsForOwnerChallenge(
        row.userId,
        row.challengeId,
      )
    } catch (error) {
      console.warn('Failed to load member challenge participants:', error)
    }

    return {
      ...row,
      challenge,
      ownerProfile,
      participantProfile,
      participants,
    }
  }



  const loadMemberChallenges = async () => {
    if (!userId) {
      setCurrentUserProfile(null)
      setPendingInviteChallenges([])
      setPendingRequestChallenges([])
      setOwnedJoinRequests([])
      setJoinedMemberChallenges([])
      setOwnedAcceptedParticipants({})
      setMemberLoading(false)
      return
    }

    setMemberLoading(true)

    try {
      const { data: myProfile } = await amplifyClient.models.UserProfile.get({
        id: userId,
      })

      setCurrentUserProfile(myProfile)

      const rowsWhereIAmParticipant = (await listAll(
        amplifyClient.models.ChallengeParticipant.list,
        {
          filter: {
            participantId: { eq: userId },
          },
        },
      )) as Array<ChallengeParticipant>

      const rowsWhereIAmOwner = (await listAll(
        amplifyClient.models.ChallengeParticipant.list,
        {
          filter: {
            userId: { eq: userId },
          },
        },
      )) as Array<ChallengeParticipant>

      const foreignRows = rowsWhereIAmParticipant.filter(
        (row) => row.userId !== userId,
      )

      const participantSideItems = (
        await Promise.all(foreignRows.map(enrichParticipantRow))
      ).filter(Boolean) as Array<MemberChallengeItem>

      const ownerSideItems = (
        await Promise.all(rowsWhereIAmOwner.map(enrichParticipantRow))
      ).filter(Boolean) as Array<MemberChallengeItem>

      setPendingInviteChallenges(
        participantSideItems.filter(
          (item) =>
            item.status === 'pending' &&
            item.direction === 'INVITE',
        ),
      )

      setPendingRequestChallenges(
        participantSideItems.filter(
          (item) =>
            item.status === 'pending' &&
            item.direction === 'REQUEST',
        ),
      )

      setJoinedMemberChallenges(
        participantSideItems.filter(
          (item) => item.status === 'accepted',
        ),
      )

      setOwnedJoinRequests(
        ownerSideItems.filter(
          (item) =>
            item.status === 'pending' &&
            item.direction === 'REQUEST',
        ),
      )

      const acceptedByChallengeId: Record<
        string,
        Array<ParticipantWithProfile>
      > = {}

      for (const item of ownerSideItems) {
        if (item.status !== 'accepted') continue

        const existing =
          acceptedByChallengeId[item.challengeId] || []

        acceptedByChallengeId[item.challengeId] = [
          ...existing,
          {
            ...item,
            profile: item.participantProfile,
          },
        ]
      }

      setOwnedAcceptedParticipants(acceptedByChallengeId)
    } catch (error) {
      console.error(
        'Failed to load member challenges:',
        error,
      )

      setCurrentUserProfile(null)
      setPendingInviteChallenges([])
      setPendingRequestChallenges([])
      setOwnedJoinRequests([])
      setJoinedMemberChallenges([])
      setOwnedAcceptedParticipants({})
    } finally {
      setMemberLoading(false)
    }
  }

  useEffect(() => {
    const loadChallenges = async () => {
      setLoading(true)

      if (!challengesData?.length || !userId) {
        setChallenges([])
        setLoading(false)
        return
      }

      try {
        const allUserChallengeData = await listAll(
          amplifyClient.models.UserChallengeData.list,
          {
            filter: {
              userId: { eq: userId },
            },
          },
        )

        const challengeIdToUserData = new Map<string, Array<UserChallengeData>>()

        for (const item of allUserChallengeData) {
          const linkedChallengeId = item.challengeId
          if (!linkedChallengeId) continue

          const existing = challengeIdToUserData.get(linkedChallengeId) || []
          existing.push(item)
          challengeIdToUserData.set(linkedChallengeId, existing)
        }

        const resolvedChallenges: Array<ChallengeWithUserData> =
          challengesData.map((challenge) => ({
            ...challenge,
            userChallengeData: challengeIdToUserData.get(challenge.id) || [],
          }))

        setChallenges(resolvedChallenges)
      } catch (error) {
        console.error('Failed to load challenges:', error)
        toast.error('Failed to load challenges')
        setChallenges([])
      } finally {
        setLoading(false)
      }
    }

    loadChallenges()
  }, [challengesData, userId])

  useEffect(() => {
    loadMemberChallenges()
  }, [userId, capitalizedCategory])

  const handleRestartChallenge = async (challengeId: string) => {
    if (!userId) return

    try {
      setLoading(true)

      const userChallengeData = (await listAll(
        amplifyClient.models.UserChallengeData.list,
        {
          filter: {
            userId: { eq: userId },
            challengeId: { eq: challengeId },
          },
        },
      )) as Array<UserChallengeData>

      const userTaskProgress = (await listAll(
        amplifyClient.models.UserTaskProgress.list,
        {
          filter: {
            userId: { eq: userId },
            challengeId: { eq: challengeId },
          },
        },
      )) as Array<Schema['UserTaskProgress']['type']>

      await Promise.all([
        ...userChallengeData.map((item) =>
          amplifyClient.models.UserChallengeData.delete({
            userId: item.userId,
            challengeId: item.challengeId,
          }),
        ),
        ...userTaskProgress.map((item) =>
          amplifyClient.models.UserTaskProgress.delete({
            userId: item.userId,
            taskCode: item.taskCode,
            taskCountry: item.taskCountry,
            challengeId: item.challengeId,
          }),
        ),
      ])

      setChallenges((prev) =>
        prev.map((challenge) =>
          challenge.id === challengeId
            ? { ...challenge, userChallengeData: [] }
            : challenge,
        ),
      )

      toast.success(t('challenges:challengeRestarted'))
      setTimeout(() => {
        window.location.reload()
      }, 500)
    } catch (error) {
      console.error('Failed to restart challenge:', error)
      toast.error(t('challenges:failedRestartChallenge'))
    } finally {
      setLoading(false)
    }
  }

  const now = Date.now()

  const inProgressChallenges = challenges.filter((ch) =>
    ch.userChallengeData.some(
      (data) => data.active && !data.waitingForHabitCompletion,
    ),
  )

  const waitingForHabitChallenges = challenges.filter((ch) =>
    ch.userChallengeData.some(
      (data) => data.active && data.waitingForHabitCompletion,
    ),
  )

  const completedChallenges = challenges.filter((ch) =>
    ch.userChallengeData.some((data) => !data.active),
  )

  const unstartedChallenges = challenges
    .filter((challenge) => challenge.userChallengeData.length === 0)
    .map((challenge) => ({ challenge, window: challengeWindow(challenge, now) }))
  const availableChallenges = unstartedChallenges
    .filter(({ window }) => window === 'open' || (isAdmin && window === 'upcoming'))
    .map(({ challenge }) => challenge)
  const upcomingChallenges = isAdmin
    ? []
    : unstartedChallenges
        .filter(({ window }) => window === 'upcoming')
        .map(({ challenge }) => challenge)
  const hasArchivedChallenges = unstartedChallenges.some(
    ({ window }) => window === 'archived',
  )

  const hasAnyChallenge =
    challenges.length > 0 ||
    pendingInviteChallenges.length > 0 ||
    pendingRequestChallenges.length > 0 ||
    ownedJoinRequests.length > 0 ||
    joinedMemberChallenges.length > 0



  return (
    <>
      <GradientBg />

      <div className="relative h-full flex-1 z-20">
        <ClearBg />

        <div className="md:hidden">
          <Header noBorder arrowPositon="left" arrowTo="/challenges" />
        </div>

        <div className="max-md:hidden">
          <Header
            arrowPositon="left"
            arrowTo="/challenges"
            title={t('challenges:whatWeCanDo')}
          />
        </div>

        <div className="px-2.5 md:px-12 mt-10 md:mt-18 pb-32 md:pb-10 flex flex-col md:items-center">
          <Text variant="h1" className="text-black! mb-6 md:text-center">
            {t('challenges:chooseYourNextChallenge')}
          </Text>

          <div
            className="text-black! mb-8 md:text-center tiptap-content"
            dangerouslySetInnerHTML={{
              __html: t('challenges:readyToTrySomethingNew'),
            }}
          />

          {loading || isLoading || memberLoading ? (
            <LoadingSpinner />
          ) : (
            <>
              {(inProgressChallenges.length > 0 ||
                waitingForHabitChallenges.length > 0) && (
                  <div className="flex flex-col gap-3 w-full mb-8">
                    <Text variant="h3" className="text-black!">
                      {t('challenges:inProgress')}
                    </Text>

                    {waitingForHabitChallenges.map((challenge) => (
                      <ChallengeCard
                        ownerProfile={currentUserProfile}
                        key={challenge.id}
                        challenge={challenge}
                        isInProgress
                        isWaitingForHabit
                        isAdmin={isAdmin}
                        participants={ownedAcceptedParticipants[challenge.id] || []}
                        onRestart={handleRestartChallenge}
                      />
                    ))}

                    {inProgressChallenges.map((challenge) => (
                      <ChallengeCard
                        ownerProfile={currentUserProfile}
                        key={challenge.id}
                        challenge={challenge}
                        isInProgress
                        isAdmin={isAdmin}
                        participants={ownedAcceptedParticipants[challenge.id] || []}
                        onRestart={handleRestartChallenge}
                      />
                    ))}
                  </div>
                )}

              {ownedJoinRequests.length > 0 && (
                <MemberChallengeSection
                  title={t('challenges:requestsToJoinYourChallenges')}
                  items={ownedJoinRequests}
                  mode="requestToMe"
                  onChanged={loadMemberChallenges}
                />
              )}

              {pendingInviteChallenges.length > 0 && (
                <MemberChallengeSection
                  title={t('challenges:challengeInvitations')}
                  items={pendingInviteChallenges}
                  mode="inviteToMe"
                  onChanged={loadMemberChallenges}
                />
              )}

              {pendingRequestChallenges.length > 0 && (
                <MemberChallengeSection
                  title={t('challenges:joinRequestsWaiting')}
                  items={pendingRequestChallenges}
                  mode="myRequestWaiting"
                  onChanged={loadMemberChallenges}
                />
              )}

              {joinedMemberChallenges.length > 0 && (
                <MemberChallengeSection
                  title={t('challenges:memberChallenges')}
                  items={joinedMemberChallenges}
                  mode="joined"
                  onChanged={loadMemberChallenges}
                />
              )}

              {availableChallenges.length > 0 && (
                <div className="flex flex-col gap-3 w-full mb-8">
                  <Text variant="h3" className="text-black!">
                    {t('challenges:available')}
                  </Text>

                  {availableChallenges.map((challenge) => (
                    <ChallengeCard
                      ownerProfile={currentUserProfile}
                      key={challenge.id}
                      challenge={challenge}
                      isInProgress={false}
                      isAdmin={isAdmin}
                      participants={ownedAcceptedParticipants[challenge.id] || []}
                      onRestart={handleRestartChallenge}
                    />
                  ))}
                </div>
              )}

              {completedChallenges.length > 0 && (
                <div className="flex flex-col gap-3 w-full mb-8">
                  <Text variant="h3" className="text-black!">
                    {t('common:completed')}
                  </Text>

                  {completedChallenges.map((challenge) => (
                    <ChallengeCard
                      ownerProfile={currentUserProfile}
                      key={challenge.id}
                      challenge={challenge}
                      isInProgress={false}
                      isCompleted
                      isAdmin={isAdmin}
                      participants={ownedAcceptedParticipants[challenge.id] || []}
                      onRestart={handleRestartChallenge}
                    />
                  ))}
                </div>
              )}

              {upcomingChallenges.length > 0 && (
                <div className="flex flex-col gap-3 w-full mb-8">
                  <Text variant="h3" className="text-black!">
                    {t('common:upcoming')}
                  </Text>

                  {upcomingChallenges.map((challenge) => (
                    <ChallengeCard
                      ownerProfile={currentUserProfile}
                      key={challenge.id}
                      challenge={challenge}
                      isInProgress={false}
                      isUnavailable
                      isAdmin={isAdmin}
                      participants={ownedAcceptedParticipants[challenge.id] || []}
                      onRestart={handleRestartChallenge}
                    />
                  ))}
                </div>
              )}

              {hasArchivedChallenges && (
                <Link
                  to="/challenges/archive"
                  className="mb-8 block w-full rounded-md bg-white p-5 font-semibold text-primary"
                >
                  {t('challenges:archive.title')}
                </Link>
              )}

              {!hasAnyChallenge && (
                <Text className="text-black!">
                  {t('challenges:noChallengesAvailable')}
                </Text>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}

function MemberChallengeSection({
  title,
  items,
  mode,
  onChanged,
}: {
  title: string
  items: Array<MemberChallengeItem>
  mode: MemberChallengeMode
  onChanged: () => void
}) {
  const groupedByOwner = items.reduce<Record<string, Array<MemberChallengeItem>>>(
    (acc, item) => {
      const key = item.userId
      acc[key] = acc[key] || []
      acc[key].push(item)
      return acc
    },
    {},
  )

  return (
    <div className="flex flex-col gap-3 w-full mb-8">
      <Text variant="h3" className="text-black!">
        {title}
      </Text>

      {Object.entries(groupedByOwner).map(([ownerId, ownerItems]) => {
        const ownerName = ownerItems[0]?.ownerProfile?.name || ownerId

        return (
          <div key={ownerId} className="flex flex-col gap-3">
            {mode !== 'requestToMe' && (
              <Text variant="small" className="text-grey! font-medium!">
                {ownerName}
              </Text>
            )}

            {ownerItems.map((item) => (
              <MemberChallengeCard
                key={`${item.userId}-${item.challengeId}-${item.participantId}`}
                item={item}
                mode={mode}
                onChanged={onChanged}
              />
            ))}
          </div>
        )
      })}
    </div>
  )
}

function MemberChallengeCard({
  item,
  mode,
  onChanged,
}: {
  item: MemberChallengeItem
  mode: MemberChallengeMode
  onChanged: () => void
}) {
  const { t } = useTranslation(['challenges', 'common', 'profile'])
  const [loading, setLoading] = useState(false)

  const respond = async (operation: 'ACCEPT' | 'REJECT') => {
    setLoading(true)

    try {
      const result = await amplifyClient.mutations.manageChallengeParticipant({
        operation,
        ownerId: item.userId,
        challengeId: item.challengeId,
        participantId: item.participantId,
      })

      if (!result.data?.success || result.errors) {
        throw new Error(result.data?.error || 'Failed to respond')
      }

      toast.success(
        operation === 'ACCEPT'
          ? t('profile:joinedChallenge')
          : t('profile:challengeInviteRejected'),
      )

      onChanged()
    } catch (error) {
      console.error('Failed to respond to challenge relation:', error)
      toast.error(t('profile:somethingWentWrong'))
    } finally {
      setLoading(false)
    }
  }

  const participantCount = (item.participants?.length || 0) + 1
  const canRespond = mode === 'inviteToMe' || mode === 'requestToMe'

  const statusText =
    mode === 'joined'
      ? t('challenges:participatingWithMember')
      : mode === 'myRequestWaiting'
        ? t('challenges:waitingForApproval')
        : mode === 'requestToMe'
          ? t('challenges:wantsToJoin')
          : t('challenges:invitedYou')

  return (
    <div className="bg-white rounded-md flex flex-col gap-4 p-5 md:shadow-5 w-full">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Text className="text-black! font-bold!">
            {item.challenge?.title || t('profile:challenge')}
          </Text>

          {mode === 'requestToMe' ? (
            <Text variant="small" className="text-grey!">
              {t('challenges:withMember', {
                name: item.participantProfile?.name || item.participantId,
              })}
            </Text>
          ) : (
            <Text variant="small" className="text-grey!">
              {t('challenges:withMember', {
                name: item.ownerProfile?.name || item.userId,
              })}
            </Text>
          )}

          <Text variant="small" className="text-grey!">
            {statusText}
          </Text>
        </div>

        <ParticipantAvatars
          ownerProfile={item.ownerProfile}
          ownerId={item.userId}
          participants={item.participants || []}
          participantCount={participantCount}
        />
      </div>

      {canRespond && (
        <div className="flex gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => respond('ACCEPT')}
            className="rounded-full bg-primary px-4 py-2 disabled:opacity-60"
          >
            <Text variant="small" className="text-white! font-medium!">
              {t('common:accept')}
            </Text>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => respond('REJECT')}
            className="rounded-full border bg-white px-4 py-2 disabled:opacity-60"
          >
            <Text variant="small" className="text-black! font-medium!">
              {t('common:reject')}
            </Text>
          </button>
        </div>
      )}
      <Link
        to="/challenges/group/$ownerId/$challengeId"
        params={{
          ownerId: item.userId,
          challengeId: item.challengeId,
        }}
        className="block"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="w-full rounded-full border bg-white px-4 py-2"
        >
          <Text variant="small" className="text-black! font-medium!">
            {t('common:openGroup')}
          </Text>
        </button>
      </Link>
    </div>
  )
}

function ParticipantAvatars({
  ownerProfile,
  ownerId,
  participants,
  participantCount,
}: {
  ownerProfile?: UserProfile | null
  ownerId: string
  participants: Array<ParticipantWithProfile>
  participantCount: number
}) {
  const { t } = useTranslation(['profile', 'challenges'])
  const [open, setOpen] = useState(false)

  if (participants.length === 0) return null

  const allParticipants = [
    {
      participantId: ownerId,
      profile: ownerProfile,
      isOwner: true,
    },
    ...participants,
  ]

  const visibleParticipants = allParticipants.slice(0, 3)

  return (
    <div onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOpen(true)
        }}
        className="flex items-center -space-x-2"
      >
        {visibleParticipants.map((participant) => (
          <AvatarCircle
            key={participant.participantId}
            userId={participant.participantId}
            name={participant.profile?.name}
            profilePictureName={participant.profile?.profilePictureName}
            fallback={participant.isOwner ? '★' : undefined}
          />
        ))}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="p-6 flex flex-col gap-5">
          <div
            className="flex flex-col gap-5"
            onClick={(e) => e.stopPropagation()}
          >
            <DialogTitle>
              {t('challenges:participantsCount', { count: participantCount })}
            </DialogTitle>

            <div className="flex flex-col gap-3">
              <ProfileLinkRow
                userId={ownerId}
                name={ownerProfile?.name}
                profilePictureName={ownerProfile?.profilePictureName}
                label={t('profile:owner')}
                isOwner
              />

              {participants.map((participant) => (
                <ProfileLinkRow
                  key={participant.participantId}
                  userId={participant.participantId}
                  name={participant.profile?.name}
                  profilePictureName={participant.profile?.profilePictureName}
                />
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}


function AvatarCircle({
  userId,
  name,
  profilePictureName,
  fallback,
  size = 'sm',
}: {
  userId: string
  name?: string | null
  profilePictureName?: string | null
  fallback?: string
  size?: 'sm' | 'md'
}) {
  const initial = fallback || name?.slice(0, 1)?.toUpperCase() || '?'
  const sizeClass = size === 'md' ? 'size-10' : 'size-8'

  const isContentAvatar = profilePictureName?.startsWith('content/avatars/')

  const { data: profileImages } = useImages({
    params: {
      resourceType: 'userdata',
      resourceId: userId,
      fileName: profilePictureName || '',
    },
    enabled: !!profilePictureName,
  })

  const imageUrl = profileImages?.[0]?.signedUrl

  return (
    <div
      className={`${sizeClass} rounded-full bg-accent border-2 border-white flex items-center justify-center overflow-hidden shrink-0`}
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={name || ''}
          className="size-full object-cover"
        />
      ) : (
        <Text variant="small" className="text-primary! font-medium!">
          {initial}
        </Text>
      )}
    </div>
  )
}

function ProfileLinkRow({
  userId,
  name,
  profilePictureName,
  label,
  isOwner = false,
}: {
  userId: string
  name?: string | null
  profilePictureName?: string | null
  label?: string
  isOwner?: boolean
}) {
  return (
    <Link
      to="/profile/view/$id"
      params={{ id: userId }}
      onClick={(e) => {
        e.stopPropagation()
      }}
      className="flex items-center gap-3 rounded-2xl border bg-white p-3"
    >
      <AvatarCircle
        userId={userId}
        name={name}
        profilePictureName={profilePictureName}
        fallback={isOwner ? '★' : undefined}
        size="md"
      />

      <div className="flex flex-col">
        <Text variant="small" className="text-black! font-medium!">
          {name || userId}
        </Text>

        {label && (
          <Text variant="small" className="text-grey!">
            {label}
          </Text>
        )}
      </div>
    </Link>
  )
}

function ChallengeCard({
  challenge,
  isInProgress,
  isWaitingForHabit = false,
  isCompleted = false,
  isUnavailable = false,
  isAdmin = false,
  ownerProfile,
  participants = [],
  onRestart,
}: {
  challenge: ChallengeWithUserData
  isInProgress: boolean
  isWaitingForHabit?: boolean
  isCompleted?: boolean
  isUnavailable?: boolean
  isAdmin?: boolean
  ownerProfile?: UserProfile | null
  participants?: Array<ParticipantWithProfile>
  onRestart?: (challengeId: string) => Promise<void>
}) {
  const { t } = useTranslation(['challenges', 'common'])
  const [isLoading, setIsLoading] = useState(false)
  const [countdown, setCountdown] = useState<string>('')
  const router = useRouter()
  const matches = useMatches()
  const { userCountry, userId } = matches[0].context


  const handleStartChallenge = async () => {
    setIsLoading(true)

    try {
      const result = await amplifyClient.mutations.startChallenge({
        challengeId: challenge.id,
        country: userCountry,
      })

      if (!result.data?.success || result.errors) {
        console.error(result)
        throw new Error('Something went wrong')
      }

      router.navigate({
        to: '/challenges/$id/nodes/start',
        params: { id: challenge.id },
      })
    } catch (error) {
      console.error('Failed to start challenge:', error)
      toast.error('Failed to start challenge')
    } finally {
      setIsLoading(false)
    }
  }

  const handleContinueChallenge = () => {
    router.navigate({
      to: '/challenges/$id/nodes/start',
      params: { id: challenge.id },
    })
  }

  const handleViewDashboard = () => {
    router.navigate({
      to: isWaitingForHabit
        ? '/challenges/$id/dashboard/tutorial'
        : '/challenges/$id/dashboard',
      params: { id: challenge.id },
    })
  }

  const hasStarted = challenge.startTime
    ? new Date(challenge.startTime) < new Date()
    : false

  useEffect(() => {
    if (!challenge.startTime) return

    const startTime = new Date(challenge.startTime).getTime()

    const updateCountdown = () => {
      const now = Date.now()
      const diff = startTime - now

      if (diff <= 0) {
        setCountdown('00:00:00')
        return
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24))
      const hours = Math.floor(
        (diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
      )
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
      const seconds = Math.floor((diff % (1000 * 60)) / 1000)

      setCountdown(
        `${days.toString().padStart(2, '0')}d:${hours
          .toString()
          .padStart(2, '0')}h:${minutes
            .toString()
            .padStart(2, '0')}m:${seconds.toString().padStart(2, '0')}s`,
      )
    }

    updateCountdown()
    const interval = setInterval(updateCountdown, 1000)

    return () => clearInterval(interval)
  }, [challenge.startTime])

  const handlePostStory = () => {
    const event = new CustomEvent('openStoryPost', {
      detail: { challengeId: challenge.id },
    })

    window.dispatchEvent(event)
  }

  const handleCardClick = () => {
    if (isUnavailable || isLoading) return

    if (isCompleted || isWaitingForHabit) {
      handleViewDashboard()
      return
    }

    if (isInProgress) {
      handleContinueChallenge()
      return
    }

    handleStartChallenge()
  }

  return (
    <div
      role="button"
      tabIndex={isUnavailable || isLoading ? -1 : 0}
      onClick={handleCardClick}
      onKeyDown={(e) => {
        if (isUnavailable || isLoading) return

        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          handleCardClick()
        }
      }}
      className={`bg-white rounded-md flex flex-wrap gap-3 items-center justify-between p-5 md:shadow-5 w-full text-left transition-opacity duration-300 ${isUnavailable || isLoading ? 'opacity-50 cursor-default' : 'cursor-pointer'
        }`}
    >
      <div className="flex flex-col gap-1">
        <Text className="text-black! font-bold!">{challenge.title}</Text>

        {isInProgress && (
          <Text variant="small" className="text-grey!">
            {t('challenges:continueWhereYouLeftOff')}
          </Text>
        )}

        {isCompleted && (
          <Text variant="small" className="text-grey!">
            {t('common:completed')}
          </Text>
        )}
      </div>

      <div className="flex items-center gap-3">
        <ParticipantAvatars
          ownerProfile={ownerProfile}
          ownerId={userId}
          participants={participants}
          participantCount={participants.length + 1}
        />
        {participants.length > 0 && (
          <Link
            to="/challenges/group/$ownerId/$challengeId"
            params={{
              ownerId: userId,
              challengeId: challenge.id,
            }}
            onClick={(e) => e.stopPropagation()}
            className="rounded-full border bg-white px-3 py-1.5"
          >
            <Text variant="small" className="text-black! font-medium!">
              {t('common:openGroup')}
            </Text>
          </Link>
        )}

        {!isCompleted && !isUnavailable && <Icon name="arrowRight" />}

        {isUnavailable && !hasStarted && <Text>{countdown}</Text>}

        {isAdmin && challenge.userChallengeData.length > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onRestart?.(challenge.id)
            }}
            className="flex items-center gap-1 bg-white border rounded-2xl shadow-1 px-3 py-1.5"
          >
            <Text className="text-primary!">{t('common:restart')}</Text>
          </button>
        )}

        {isCompleted && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              handlePostStory()
            }}
            className="flex items-center gap-1 bg-accent rounded-2xl shadow-1 px-3 py-1.5"
          >
            <ShareIcon className="size-4.5 text-primary" />
            <Text className="text-primary!">{t('common:postAboutIt')}</Text>
          </button>
        )}
      </div>
    </div>

  )
}
