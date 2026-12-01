import {
  Link,
  createFileRoute,
  useMatches,
  useRouter,
} from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'

import PlusIcon from '@/assets/icons/plus.svg?react'
import { Button } from '@/components/atoms/Button'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { SectionTab } from '@/components/atoms/SectionTab'
import { Text } from '@/components/atoms/Text'
import { ClearBg } from '@/components/organisms/ClearBg'
import { CreateGroupDialog } from '@/components/organisms/CreateGroupDialog'
import { Header } from '@/components/organisms/Header'
import {
  useGroups,
  useJoinGroup,
  useManageGroupMember,
  useUserGroups,
} from '@/hooks/useGroups'
import { useImages } from '@/hooks/useImages'
import { useInvites } from '@/hooks/useInvites'
import { amplifyClient } from '@/utils/amplifyClient'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/Dialog'

export const Route = createFileRoute('/_authed/profile/my-groups')({
  validateSearch: (search) => {
    return {
      id: search.id as string | undefined,
    }
  },
  component: RouteComponent,
})

function GroupPlaceholderIcon({
  size = 'md',
}: {
  size?: 'sm' | 'md' | 'lg'
}) {
  const iconSize =
    size === 'lg' ? 'size-14 md:size-24' : size === 'md' ? 'size-9' : 'size-6'

  return (
    <div className="w-full h-full rounded-full bg-[#F7F7F7] flex items-center justify-center">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={`${iconSize} text-primary`}
        aria-hidden="true"
      >
        <path
          d="M8.75 11.25a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M15.75 12.25a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M3.75 19.25c.55-3.05 2.45-5 5-5s4.45 1.95 5 5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M13.75 15.25c2.65.15 4.35 1.65 4.75 4"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

function RouteComponent() {
  const { t } = useTranslation(['profile', 'common'])
  const matches = useMatches()
  const context = matches[0].context
  const router = useRouter()
  const queryClient = useQueryClient()

  const [selectedTab, setSelectedTab] = useState<
    'joined' | 'discover' | 'invitations'
  >('joined')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false)
  const [pendingInviteData, setPendingInviteData] = useState<{
    id: string
    resourceId: string
    groupName?: string
    message?: string
  } | null>(null)

  const { data: userGroupsData, isLoading: userGroupsLoading } = useUserGroups()

  const joinedGroups = userGroupsData?.joinedGroups || []
  const adminGroups = userGroupsData?.adminGroups || []
  const allGroups = userGroupsData?.allGroups || []

  const { data: allAvailableGroups, isLoading: allGroupsLoading } = useGroups({
    filter: { country: context.userCountry },
  })

  const { data: pendingInvites, isLoading: invitesLoading } = useInvites({
    filter: {
      inviteeId: { eq: context.userId },
      resourceType: 'group',
      status: 'pending',
    },
  })

  const { updateInviteAsync } = useInvites()
  const { mutateAsync: joinGroupAsync } = useJoinGroup()

  const userGroupIds = new Set(
    (allGroups as any[]).map((g: any) => g.id),
  )
  const discoverableGroups =
    allAvailableGroups?.filter((g) => !userGroupIds.has(g.id)) || []

  const inviteId = Route.useSearch().id

  const handleConfirmJoin = async () => {
    if (!pendingInviteData) return

    try {
      setConfirmDialogOpen(false)
      await joinGroupAsync({ groupId: pendingInviteData.resourceId })
      await updateInviteAsync({
        id: pendingInviteData.id,
        status: 'accepted',
        inviteeId: context.userId,
      })
      await queryClient.invalidateQueries({ queryKey: ['userGroups'] })
      await queryClient.invalidateQueries({ queryKey: ['groupMembers'] })
      setPendingInviteData(null)
      toast.success(t('profile:joinedGroupSuccess'))
    } catch (err) {
      console.error(err)
      toast.error(t('profile:failedJoinGroup'))
    }
  }

  useEffect(() => {
    const handleInviteLink = async () => {
      if (inviteId && !userGroupsLoading) {
        try {
          const { data: invite } = await amplifyClient.models.Invite.get({
            id: inviteId,
          })

          if (!invite) {
            toast.error(t('profile:invalidInviteLink'))
            router.navigate({
              to: '/profile/my-groups',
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
              to: '/profile/my-groups',
              search: { id: undefined },
            })
            return
          }

          if (invite.resourceType === 'household') {
            router.navigate({
              to: '/profile/invites',
              search: { id: inviteId },
            })
            return
          }

          if (invite.status !== 'pending') {
            toast.error(t('profile:inviteAlreadyUsed'))
            router.navigate({
              to: '/profile/my-groups',
              search: { id: undefined },
            })
            return
          }

          const isAlreadyMember = (allGroups as any[]).some(
            (group) => group.id === invite.resourceId,
          )
          if (isAlreadyMember) {
            toast.info(t('profile:alreadyInGroup'))
            router.navigate({
              to: '/profile/my-groups',
              search: { id: undefined },
            })
            return
          }

          const { data: groupCheck } = await amplifyClient.models.Group.get({
            id: invite.resourceId,
          })

          if (!groupCheck || !groupCheck.name) {
            toast.error(t('profile:groupNoLongerExists'))
            router.navigate({
              to: '/profile/my-groups',
              search: { id: undefined },
            })
            return
          }

          setPendingInviteData({
            id: invite.id,
            resourceId: invite.resourceId,
            groupName: groupCheck.name,
            message: invite.inviteData?.message,
          })
          setConfirmDialogOpen(true)
          router.navigate({
            to: '/profile/my-groups',
            search: { id: undefined },
          })
        } catch (err) {
          console.error(err)
          toast.error(t('profile:failedProcessInvite'))
          router.navigate({
            to: '/profile/my-groups',
            search: { id: undefined },
          })
        }
      }
    }
    handleInviteLink()
  }, [inviteId, userGroupsLoading, allGroups, router, t])

  return (
    <>
      <CreateGroupDialog
        dialogOpen={createDialogOpen}
        setDialogOpen={setCreateDialogOpen}
        onComplete={() =>
          queryClient.invalidateQueries({ queryKey: ['userGroups'] })
        }
      />

      <Dialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('profile:joinGroup')}</DialogTitle>
          </DialogHeader>
          <DialogDescription className="text-center">
            <Text variant="body" className="text-black! mb-2">
              {pendingInviteData?.message ||
                `You have been invited to join ${pendingInviteData?.groupName || 'a group'}.`}
            </Text>
            <Text variant="body" className="text-black! mt-2">
              Do you want to join this group?
            </Text>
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
            <Button onClick={handleConfirmJoin} className="flex-1">
              {t('profile:joinGroup')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="relative flex flex-col pb-8 md:pb-16">
        <ClearBg />
        <Header title={t('profile:myGroups')} className="max-md:hidden" />
        <Header
          title={t('profile:myGroups')}
          arrowPositon="left"
          arrowTo="/profile/view/0"
          className="md:hidden"
        >
          <Button
            variant="secondary"
            className="rounded-full border-border w-fit text-black ml-auto mr-2.5"
            onClick={() => setCreateDialogOpen(true)}
          >
            <PlusIcon />
            {t('profile:createGroup')}
          </Button>
        </Header>

        <div className="flex flex-col gap-6 px-4 md:px-12 pt-6">
          <div className="flex items-center">
            <SectionTab
              selected={selectedTab === 'joined'}
              label={t('profile:joined')}
              onClick={() => setSelectedTab('joined')}
              alternative
            />
            <SectionTab
              selected={selectedTab === 'discover'}
              label={t('profile:discover')}
              onClick={() => setSelectedTab('discover')}
              alternative
            />
            <SectionTab
              selected={selectedTab === 'invitations'}
              label={t('profile:invitations')}
              onClick={() => setSelectedTab('invitations')}
              alternative
            />

            <Button
              variant="secondary"
              className="rounded-full border-border w-fit text-black ml-auto max-md:hidden"
              onClick={() => setCreateDialogOpen(true)}
            >
              <PlusIcon />
              {t('profile:createGroup')}
            </Button>
          </div>

          {selectedTab === 'joined' && (
            <JoinedTab
              joinedGroups={joinedGroups}
              adminGroups={adminGroups}
              isLoading={userGroupsLoading}
            />
          )}

          {selectedTab === 'discover' && (
            <DiscoverTab
              groups={discoverableGroups}
              isLoading={allGroupsLoading}
              onJoinSuccess={() =>
                queryClient.invalidateQueries({ queryKey: ['userGroups'] })
              }
            />
          )}

          {selectedTab === 'invitations' && (
            <InvitationsTab
              invites={pendingInvites || []}
              isLoading={invitesLoading}
            />
          )}
        </div>
      </div>
    </>
  )
}

interface JoinedTabProps {
  joinedGroups: Array<any>
  adminGroups: Array<any>
  isLoading: boolean
}

function JoinedTab({ joinedGroups, adminGroups, isLoading }: JoinedTabProps) {
  const { t } = useTranslation(['profile'])

  const { mutateAsync: manageGroupMemberAsync, isPending: isManaging } =
    useManageGroupMember()

  const handleLeave = async (groupId: string) => {
    try {
      await manageGroupMemberAsync({
        operation: 'LEAVE',
        groupId,
      })
      toast.success(t('profile:leftGroupSuccess'))
      window.location.reload()
    } catch (error) {
      console.error(error)
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <LoadingSpinner />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="shadow-5 rounded-2xl p-7 flex flex-col gap-5">
        <Text variant="h4" mobileVariant="h3" className="text-black!">
          {t('profile:joinedGroups')}
        </Text>
        {joinedGroups.length === 0 ? (
          <Text className="text-gray-500">{t('profile:noGroupsJoined')}</Text>
        ) : (
          <div className="flex flex-col gap-3">
            {joinedGroups.map((group: any) => (
              <GroupListItem
                key={group.id}
                group={group}
                memberCount={group.memberCount}
                showViewButton
                showLeaveButton
                onLeave={handleLeave}
                isLeaving={isManaging}
              />
            ))}
          </div>
        )}
      </div>

      <div className="shadow-5 rounded-2xl p-7 flex flex-col gap-5">
        <Text variant="h4" mobileVariant="h3" className="text-black!">
          {t('profile:createdGroups')}
        </Text>
        {adminGroups.length === 0 ? (
          <Text className="text-gray-500">{t('profile:noGroupsCreated')}</Text>
        ) : (
          <div className="flex flex-col gap-3">
            {adminGroups.map((group: any) => (
              <GroupListItem
                key={group.id}
                group={group}
                memberCount={group.memberCount}
                isAdmin
                showViewButton
                showLeaveButton
                onLeave={handleLeave}
                isLeaving={isManaging}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

interface DiscoverTabProps {
  groups: Array<any>
  isLoading: boolean
  onJoinSuccess: () => void
}

function DiscoverTab({ groups, isLoading, onJoinSuccess }: DiscoverTabProps) {
  const { t } = useTranslation(['profile'])
  const { mutateAsync: joinGroupAsync, isPending: isJoining } = useJoinGroup()

  const handleJoin = async (groupId: string) => {
    try {
      await joinGroupAsync({ groupId })
      toast.success(t('profile:joinedGroupSuccess'))
      onJoinSuccess()
    } catch (error) {
      console.error(error)
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <LoadingSpinner />
      </div>
    )
  }

  return (
    <div className="shadow-5 rounded-2xl p-7 flex flex-col gap-5">
      <Text variant="h4" mobileVariant="h3" className="text-black!">
        {t('profile:suggestedForYou')}
      </Text>
      {groups.length === 0 ? (
        <Text className="text-gray-500">{t('profile:noGroupsToDiscover')}</Text>
      ) : (
        <div className="flex flex-col gap-3">
          {groups.map((group: any) => (
            <GroupListItem
              key={group.id}
              group={group}
              showJoinButton
              onJoin={() => handleJoin(group.id)}
              isJoining={isJoining}
            />
          ))}
        </div>
      )}
    </div>
  )
}

interface InvitationsTabProps {
  invites: Array<any>
  isLoading: boolean
}

function InvitationsTab({ invites, isLoading }: InvitationsTabProps) {
  const { t } = useTranslation(['profile', 'common'])
  const { updateInviteAsync } = useInvites()
  const { mutateAsync: joinGroupAsync } = useJoinGroup()

  const handleAccept = async (invite: any) => {
    try {
      await joinGroupAsync({ groupId: invite.resourceId })
      await updateInviteAsync({ id: invite.id, status: 'accepted' })
      toast.success(t('profile:joinedGroupSuccess'))
    } catch (error) {
      console.error(error)
    }
  }

  const handleDecline = async (inviteId: string) => {
    try {
      await updateInviteAsync({ id: inviteId, status: 'rejected' })
    } catch (error) {
      console.error(error)
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <LoadingSpinner />
      </div>
    )
  }

  return (
    <div className="shadow-5 rounded-2xl p-7 flex flex-col gap-5">
      <Text variant="h4" mobileVariant="h3" className="text-black!">
        {t('profile:groupInvitations')}
      </Text>
      {invites.length === 0 ? (
        <Text className="text-gray-500">
          {t('profile:noPendingGroupInvites')}
        </Text>
      ) : (
        <div className="flex flex-col gap-3">
          {invites.map((invite) => (
            <div
              key={invite.id}
              className="flex items-center py-3 px-4 justify-between bg-[#E3E3E333] rounded-md"
            >
              <div className="flex flex-col">
                <Text variant="ui-label" className="text-black!">
                  {invite.inviteData?.message || 'Group invitation'}
                </Text>
                <Text variant="small" className="text-gray-500">
                  From: {invite.inviterId.slice(0, 8)}...
                </Text>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  className="text-destructive border-border text-sm"
                  onClick={() => handleDecline(invite.id)}
                >
                  {t('common:cancel')}
                </Button>
                <Link
                  to="/profile/groups/$groupId"
                  params={{ groupId: invite.resourceId }}
                >
                  <Button variant="secondary" className="border-border text-sm">
                    {t('profile:viewGroup')}
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

interface GroupListItemProps {
  group: any
  memberCount?: number
  showViewButton?: boolean
  showLeaveButton?: boolean
  showJoinButton?: boolean
  isAdmin?: boolean
  onJoin?: () => void
  onLeave?: (groupId: string) => void
  isJoining?: boolean
  isLeaving?: boolean
}

function GroupListItem({
  group,
  memberCount,
  showViewButton,
  showLeaveButton,
  showJoinButton,
  isAdmin,
  onJoin,
  onLeave,
  isJoining,
  isLeaving,
}: GroupListItemProps) {
  const { t } = useTranslation(['profile', 'common'])

  const { data: iconImages } = useImages({
    params: {
      resourceType: 'group',
      resourceId: group.id,
      fileName: group.iconFileName,
    },
    enabled: !!group.iconFileName,
  })

  const iconUrl = iconImages?.[0]?.signedUrl

  return (
    <div className="flex items-center max-md:flex-col max-md:gap-7 py-3 px-4 justify-between bg-[#E3E3E333] rounded-md">
      <div className="flex items-center gap-3 w-full">
        <div className="relative size-10 rounded-full bg-[#F7F7F7] overflow-hidden flex items-center justify-center">
          <GroupPlaceholderIcon size="sm" />

          {iconUrl && (
            <img
              key={iconUrl}
              src={iconUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 size-full object-cover rounded-full z-[1]"
              onError={(event) => {
                event.currentTarget.style.display = 'none'
              }}
            />
          )}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <Text variant="ui-label" className="text-black!">
              {group.name}
            </Text>
            {isAdmin && (
              <span className="text-xs bg-accent px-2 py-0.5 rounded-full">
                {t('profile:adminBadge')}
              </span>
            )}
          </div>
          {memberCount !== undefined && (
            <Text variant="small" className="text-gray-500">
              {t('profile:memberCount', { count: memberCount })}
            </Text>
          )}
        </div>
      </div>
      <div className="flex gap-2 w-full">
        {showLeaveButton && (
          <Button
            onClick={() => onLeave?.(group.id)}
            variant="outline"
            className="text-destructive"
            disabled={isLeaving}
          >
            {isLeaving ? t('common:loading') : t('profile:leaveGroup')}
          </Button>
        )}
        {showViewButton && (
          <Link
            to="/profile/groups/$groupId"
            params={{ groupId: group.id }}
            className="w-full"
          >
            <Button>{t('profile:viewGroup')}</Button>
          </Link>
        )}
        {showJoinButton && (
          <Button
            variant="primary"
            className="border-border text-sm"
            onClick={onJoin}
            disabled={isJoining}
          >
            {t('profile:joinGroup')}
          </Button>
        )}
      </div>
    </div>
  )
}
