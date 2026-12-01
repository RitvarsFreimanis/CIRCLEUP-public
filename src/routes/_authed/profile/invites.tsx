import { createFileRoute, useMatches, useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import type { Schema } from 'amplify/data/resource'
import PlusIcon from '@/assets/icons/plus.svg?react'
import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { ClearBg } from '@/components/organisms/ClearBg'
import { Header } from '@/components/organisms/Header'
import { NewHousholdForm } from '@/components/organisms/NewHousholdForm'
import { UserInviteDialog } from '@/components/organisms/UserInviteDialog'
import { useHousehold } from '@/hooks/useHousehold'
import { useInvites } from '@/hooks/useInvites'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { amplifyClient } from '@/utils/amplifyClient'
import { useUserProfile } from '@/hooks/useUserProfile'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/Dialog'

type Member = Schema['UserProfile']['type']

export const Route = createFileRoute('/_authed/profile/invites')({
  validateSearch: (search) => {
    return {
      id: search.id as string | undefined,
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation([
    'profile',
    'common',
    'validation',
    'households',
  ])
  const matches = useMatches()
  const context = matches[0].context
  const queryClient = useQueryClient()
  const [members, setMembers] = useState<Array<Member>>([])
  const [membersLoading, setMembersLoading] = useState(false)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false)
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false)
  const [pendingInviteData, setPendingInviteData] = useState<{
    id: string
    resourceId: string
    resourceType: 'household' | 'group'
    message?: string
  } | null>(null)
  const [inviters, setInviters] = useState<Record<string, string>>({})
  const {
    data: invites,
    updateInvite,
    updateInviteAsync,
    isLoading: invitesLoading,
  } = useInvites({
    filter: {
      inviteeId: { eq: context.userId },
      status: 'pending',
      resourceType: 'household',
    },
  })

  const {
    data: userData,
    updateUserProfileAsync,
    isLoading: userDataLoading,
  } = useUserProfile({
    filter: { id: context.userId },
  })

  const { data: household, isLoading: householdLoading } = useHousehold({
    id: userData?.[0].householdId ?? undefined,
    enabled: !!userData?.[0].householdId,
  })

  const loadMembers = async () => {
    if (!household) return
    setMembersLoading(true)
    try {
      const { data } = await household.members()
      setMembers(data)
    } finally {
      setMembersLoading(false)
    }
  }

  useEffect(() => {
    if (household) {
      loadMembers()
    }
  }, [household])

  useEffect(() => {
    const fetchInviters = async () => {
      if (!invites || invites.length === 0) return

      const inviterNames: Record<string, string> = {}
      await Promise.all(
        invites.map(async (invite) => {
          try {
            const { data: inviter } =
              await amplifyClient.models.UserProfile.get({
                id: invite.inviterId,
              })
            if (inviter) {
              inviterNames[invite.inviterId] =
                inviter.name || t('profile:unknown')
            }
          } catch (err) {
            console.error('Failed to fetch inviter:', err)
            inviterNames[invite.inviterId] = t('profile:unknown')
          }
        }),
      )
      setInviters(inviterNames)
    }

    fetchInviters()
  }, [invites])

  const router = useRouter()

  const inviteId = Route.useSearch().id

  useEffect(() => {
    const handleInviteLink = async () => {
      if (inviteId && !userDataLoading && userData && !householdLoading) {
        try {
          const { data: invite } = await amplifyClient.models.Invite.get({
            id: inviteId,
          })

          if (!invite) {
            toast.error(t('profile:invalidInviteLink'))
            router.navigate({
              to: '/profile/invites',
              search: { id: undefined },
            })
            return
          }

          const { data: inviter } = await amplifyClient.models.UserProfile.get({
            id: invite.inviterId,
          })

          if (
            context.userCountry &&
            inviter?.country &&
            inviter.country !== context.userCountry
          ) {
            toast.error(t('profile:inviteFromDifferentCountry'))
            router.navigate({
              to: '/profile/invites',
              search: { id: undefined },
            })
            return
          }

          if (invite.resourceType === 'group') {
            router.navigate({
              to: '/profile/my-groups',
              search: { id: inviteId },
            })
            return
          }

          if (invite.status !== 'pending') {
            toast.error(t('profile:inviteAlreadyUsed'))
            router.navigate({
              to: '/profile/invites',
              search: { id: undefined },
            })
            return
          }

          if (userData[0].householdId === invite.resourceId) {
            toast.info(t('profile:alreadyInHousehold'))
            router.navigate({
              to: '/profile/invites',
              search: { id: undefined },
            })
            return
          }

          const { data: householdCheck } =
            await amplifyClient.models.Household.get({
              id: invite.resourceId,
            })

          if (!householdCheck || !householdCheck.name) {
            toast.error(t('profile:householdNoLongerExists'))
            router.navigate({
              to: '/profile/invites',
              search: { id: undefined },
            })
            return
          }

          setPendingInviteData({
            id: invite.id,
            resourceId: invite.resourceId,
            resourceType: invite.resourceType,
            message: invite.inviteData?.message,
          })
          setConfirmDialogOpen(true)
          router.navigate({
            to: '/profile/invites',
            search: { id: undefined },
          })
        } catch (err) {
          console.error(err)
          toast.error(t('profile:failedProcessInvite'))
          router.navigate({ to: '/profile/invites', search: { id: undefined } })
        }
      }
    }
    handleInviteLink()
  }, [household, householdLoading, userDataLoading, userData, inviteId, router])

  const handleAcceptInvite = (
    acceptInviteId: string,
    resourceId: string,
    resourceType: 'household' | 'group',
    message?: string,
  ) => {
    setPendingInviteData({
      id: acceptInviteId,
      resourceId,
      resourceType,
      message,
    })
    setConfirmDialogOpen(true)
  }

  const handleRemoveMember = async (memberId: string) => {
    if (!household) return
    try {
      const result = await amplifyClient.mutations.removeHouseholdMember({
        memberId,
        householdId: household.id,
      })

      if (result.errors || !result.data?.success) {
        toast.error(result.data?.error || t('profile:failedRemoveMember'))
        return
      }

      toast.success(t('profile:memberRemoved'))
      await loadMembers()
    } catch (err) {
      console.error(err)
      toast.error(t('profile:failedRemoveMember'))
    }
  }

  const handleLeaveHousehold = async () => {
    if (!household) return
    try {
      const result = await amplifyClient.mutations.removeHouseholdMember({
        memberId: context.userId,
        householdId: household.id,
      })

      if (result.errors || !result.data?.success) {
        toast.error(result.data?.error || t('profile:failedLeaveHousehold'))
        return
      }

      toast.success(t('profile:leftHousehold'))
      setMembers([])
      await queryClient.invalidateQueries({ queryKey: ['userProfile'] })
      await queryClient.invalidateQueries({ queryKey: ['household'] })
    } catch (err) {
      console.error(err)
      toast.error(t('profile:failedLeaveHousehold'))
    }
  }

  const handleConfirmJoinOrSwitch = async () => {
    if (!pendingInviteData) return

    try {
      setConfirmDialogOpen(false)
      if (household) {
        const leaveResult = await amplifyClient.mutations.removeHouseholdMember(
          {
            memberId: context.userId,
            householdId: household.id,
          },
        )

        if (leaveResult.errors || !leaveResult.data?.success) {
          toast.error(
            leaveResult.data?.error || t('profile:failedLeaveHousehold'),
          )
          return
        }
      }

      await updateInviteAsync({
        id: pendingInviteData.id,
        status: 'accepted',
        inviteeId: context.userId,
      })

      await updateUserProfileAsync({
        id: context.userId,
        householdId: pendingInviteData.resourceId,
      })
      await queryClient.invalidateQueries({ queryKey: ['userProfile'] })
      await queryClient.invalidateQueries({ queryKey: ['household'] })

      setPendingInviteData(null)
      setMembers([])

      toast.success(
        household
          ? t('profile:switchedHouseholds')
          : t('profile:joinedHousehold'),
      )
    } catch (err) {
      console.error(err)
      toast.error(
        household
          ? t('profile:failedSwitchHouseholds')
          : t('profile:failedJoinHousehold'),
      )
    }
  }

  const handleDeleteHousehold = async () => {
    if (!household) return

    if (!confirm(t('households:confirmDeleteHousehold'))) {
      return
    }

    try {
      const result = await amplifyClient.models.Household.delete({
        id: household.id,
      })

      if (result.errors) {
        toast.error(t('profile:failedDeleteHousehold'))
        return
      }

      toast.success(t('households:householdDeleted'))
      setMembers([])
      await queryClient.invalidateQueries({ queryKey: ['userProfile'] })
      await queryClient.invalidateQueries({ queryKey: ['household'] })
    } catch (err) {
      console.error(err)
      toast.error(t('profile:failedDeleteHousehold'))
    }
  }

  const isOwner = household?.ownerId === context.userId

  return (
    <>
      <NewHousholdForm dialogOpen={dialogOpen} setDialogOpen={setDialogOpen} />
      {household && (
        <UserInviteDialog
          open={inviteDialogOpen}
          onOpenChange={setInviteDialogOpen}
          resourceType="household"
          resourceId={household.id}
          resourceName={household.name}
          currentUserId={context.userId}
          currentUserCountry={context.userCountry}
        />
      )}
      <Dialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {household
                ? t('profile:switchHousehold')
                : t('profile:joinHousehold')}
            </DialogTitle>
          </DialogHeader>
          <DialogDescription className="text-center">
            <Text variant="body" className="text-black! mb-2">
              {pendingInviteData?.message ||
                t('profile:invitedToJoinHousehold')}
            </Text>

            {household && (
              <>
                <Text variant="body" className="text-black!">
                  {t('profile:currentlyInHousehold', { name: household.name })}
                </Text>
                <Text variant="body" className="text-black! mt-2">
                  {t('profile:leaveAndJoinConfirm')}
                </Text>
              </>
            )}

            {!household && (
              <Text variant="body" className="text-black! mt-2">
                {t('profile:joinHouseholdConfirm')}
              </Text>
            )}
          </DialogDescription>
          <DialogFooter className="flex gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setConfirmDialogOpen(false)
                setPendingInviteData(null)
              }}
              className="flex-1"
            >
              {t('common:cancel')}
            </Button>
            <Button onClick={handleConfirmJoinOrSwitch} className="flex-1">
              {household
                ? t('profile:switchHousehold')
                : t('profile:joinHousehold')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <div className="relative flex flex-col pb-8 md:pb-16">
        <ClearBg />
        <Header title={t('profile:invites')} className="max-md:hidden" />
        <Header
          title={t('profile:invites')}
          arrowPositon="left"
          arrowTo="/profile/view/0"
          className="md:hidden"
        />
        <div className="flex flex-col gap-8 p-12">
          <div className="shadow-5 rounded-2xl p-7 flex flex-col gap-7">
            <div className="flex items-center justify-between">
              <Text variant="h4" mobileVariant="h3" className="text-black!">
                {household?.name || t('profile:myHousehold')}
              </Text>
              {!household && (
                <Button
                  variant="secondary"
                  className="rounded-full border-border w-fit text-black"
                  onClick={() => setDialogOpen(true)}
                >
                  <PlusIcon />
                  {t('common:create')}
                </Button>
              )}
              {isOwner && (
                <Button
                  variant="secondary"
                  className="rounded-full border-border w-fit text-black"
                  onClick={() => setInviteDialogOpen(true)}
                >
                  <PlusIcon />
                  {t('profile:sendInvite')}
                </Button>
              )}
            </div>
            <div className="flex flex-col gap-3">
              {householdLoading || membersLoading ? (
                <div className="flex justify-center w-full">
                  <LoadingSpinner />
                </div>
              ) : !household ? (
                <Text>{t('profile:notPartOfHousehold')}</Text>
              ) : (
                members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center h-[62px] pl-6 pr-3 justify-between bg-[#E3E3E333] rounded-md"
                  >
                    <Text variant="ui-label" className="text-black!">
                      {member.name || member.id}
                    </Text>
                    {!isOwner && member.id === context.userId && (
                      <Button
                        variant="secondary"
                        className="text-destructive border-border w-fit"
                        onClick={() => handleLeaveHousehold()}
                      >
                        {t('households:leave')}
                      </Button>
                    )}
                    {isOwner && member.id !== context.userId && (
                      <Button
                        variant="secondary"
                        className="text-destructive border-border w-fit"
                        onClick={() => handleRemoveMember(member.id)}
                      >
                        {t('households:removeMember')}
                      </Button>
                    )}
                    {isOwner && member.id === context.userId && (
                      <Button
                        variant="secondary"
                        className="text-destructive border-border w-fit"
                        onClick={() => handleDeleteHousehold()}
                      >
                        {t('households:delete')}
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="shadow-5 rounded-2xl p-7 flex flex-col gap-7">
            <Text variant="h4" mobileVariant="h3" className="text-black!">
              {t('profile:invites')}
            </Text>
            <div className="flex flex-col gap-3">
              {invitesLoading && (
                <div className="flex justify-center w-full">
                  <LoadingSpinner />
                </div>
              )}
              {(!invites || invites.length === 0) && !invitesLoading && (
                <Text>{t('profile:invitesNotFound')}</Text>
              )}
              {invites?.map((invite) => (
                <div
                  key={invite.id}
                  className="flex items-center py-2 pl-6 pr-3 justify-between bg-[#E3E3E333] rounded-md"
                >
                  <div className="flex flex-col">
                    <Text variant="small">
                      {inviters[invite.inviterId] || t('common:loading')}
                    </Text>
                    <Text variant="ui-label" className="text-black!">
                      {invite.inviteData?.message ||
                        t('profile:sentInviteToHousehold')}
                    </Text>
                  </div>
                  <div className="flex gap-4">
                    <Button
                      variant="secondary"
                      className="text-destructive border-border"
                      onClick={() =>
                        updateInvite({
                          id: invite.id,
                          status: 'rejected',
                        })
                      }
                    >
                      {t('common:cancel')}
                    </Button>
                    <Button
                      onClick={() =>
                        handleAcceptInvite(
                          invite.id,
                          invite.resourceId,
                          invite.resourceType,
                          invite.inviteData?.message,
                        )
                      }
                    >
                      {t('common:continue')}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
