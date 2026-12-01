import {
  createFileRoute,
  useMatches,
  useNavigate,
} from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/Dialog'
import { ClearBg } from '@/components/organisms/ClearBg'
import { EditGroupDialog } from '@/components/organisms/EditGroupDialog'
import { GroupMemberDialog } from '@/components/organisms/GroupMemberDialog'
import { Header } from '@/components/organisms/Header'
import {
  useGroupMembers,
  useGroupMembership,
  useGroups,
  useManageGroupMember,
} from '@/hooks/useGroups'
import { useImages } from '@/hooks/useImages'
import { amplifyClient } from '@/utils/amplifyClient'
import DotIcon from '@/assets/icons/dots.svg?react'
import SearchIcon from '@/assets/icons/search.svg?react'

type GroupMember = Schema['GroupMember']['type']
type UserProfile = Schema['UserProfile']['type']

interface MemberWithProfile {
  membership: GroupMember
  user: UserProfile
}

export const Route = createFileRoute('/_authed/profile/groups/$groupId/manage')(
  {
    component: RouteComponent,
  },
)

function ProfilePlaceholderIcon({
  size = 'md',
}: {
  size?: 'sm' | 'md' | 'lg'
}) {
  const iconSize =
    size === 'lg' ? 'size-14 md:size-24' : size === 'md' ? 'size-8' : 'size-5'

  return (
    <div className="w-full h-full rounded-full bg-[#F7F7F7] flex items-center justify-center">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={`${iconSize} text-primary`}
        aria-hidden="true"
      >
        <path
          d="M12 12.5c2.35 0 4.25-1.9 4.25-4.25S14.35 4 12 4 7.75 5.9 7.75 8.25 9.65 12.5 12 12.5Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M4.75 20c.8-3.25 3.55-5.4 7.25-5.4s6.45 2.15 7.25 5.4"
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
  const { groupId } = Route.useParams()
  const matches = useMatches()
  const context = matches[0].context
  const navigate = useNavigate()

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMember, setSelectedMember] =
    useState<MemberWithProfile | null>(null)
  const [membersWithProfiles, setMembersWithProfiles] = useState<
    Array<MemberWithProfile>
  >([])
  const [loadingProfiles, setLoadingProfiles] = useState(true)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)

  const { data: groups, isLoading: groupLoading } = useGroups({
    filter: { id: groupId },
  })
  const group = groups?.[0]

  const { data: members, isLoading: membersLoading } = useGroupMembers({
    filter: { groupId },
  })

  const { data: currentUserMembership, isLoading: isMembershipLoading } =
    useGroupMembership({ groupId })

  const { mutateAsync: manageGroupMemberAsync } = useManageGroupMember()

  const isCurrentUserAdmin = currentUserMembership?.role === 'admin'

  useEffect(() => {
    const loadProfiles = async () => {
      if (!members || members.length === 0) {
        setMembersWithProfiles([])
        setLoadingProfiles(false)
        return
      }

      setLoadingProfiles(true)
      try {
        const profiles = await Promise.all(
          members.map(async (membership) => {
            const { data: user } = await amplifyClient.models.UserProfile.get({
              id: membership.userId,
            })
            return { membership, user: user! }
          }),
        )
        setMembersWithProfiles(profiles.filter((p) => p.user))
      } catch (error) {
        console.error('Error loading profiles:', error)
      } finally {
        setLoadingProfiles(false)
      }
    }

    loadProfiles()
  }, [members])

  useEffect(() => {
    if (!isMembershipLoading && !isCurrentUserAdmin && !groupLoading) {
      navigate({ to: '/profile/groups/$groupId', params: { groupId } })
    }
  }, [isCurrentUserAdmin, isMembershipLoading, groupLoading, groupId, navigate])

  const handleRemoveMember = async (userId: string) => {
    try {
      await manageGroupMemberAsync({
        operation: 'REMOVE',
        groupId,
        targetUserId: userId,
      })
      toast.success(t('profile:memberRemoved'))
    } catch (error) {
      console.error(error)
    }
  }

  const handleMakeAdmin = async (userId: string) => {
    try {
      await manageGroupMemberAsync({
        operation: 'TRANSFER_ADMIN',
        groupId,
        targetUserId: userId,
      })
      toast.success(t('profile:adminTransferred'))
    } catch (error) {
      console.error(error)
    }
  }

  const handleDeleteGroup = async () => {
    try {
      await manageGroupMemberAsync({
        operation: 'DELETE',
        groupId,
      })
      toast.success(t('profile:groupDeleted'))
      navigate({ to: '/profile/my-groups' })
    } catch (error) {
      console.error(error)
    }
  }

  const filteredMembers = membersWithProfiles.filter((m) =>
    m.user.name.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  if (groupLoading || membersLoading || isMembershipLoading) {
    return (
      <div className="relative flex flex-col pb-8 md:pb-16">
        <ClearBg />
        <Header title={t('common:loading')} className="max-md:hidden" />
        <Header
          title={t('common:loading')}
          arrowPositon="left"
          arrowTo={`/profile/groups/${groupId}`}
          className="md:hidden"
        />
        <div className="flex justify-center py-12">
          <LoadingSpinner />
        </div>
      </div>
    )
  }

  if (!group) {
    return (
      <div className="relative flex flex-col pb-8 md:pb-16">
        <ClearBg />
        <Header title={t('common:error')} className="max-md:hidden" />
        <Header
          title={t('common:error')}
          arrowPositon="left"
          arrowTo="/profile/my-groups"
          className="md:hidden"
        />
        <div className="flex justify-center py-12">
          <Text>Group not found</Text>
        </div>
      </div>
    )
  }

  return (
    <>
      {group && (
        <EditGroupDialog
          group={group}
          dialogOpen={editDialogOpen}
          setDialogOpen={setEditDialogOpen}
        />
      )}

      <GroupMemberDialog
        selectedMember={selectedMember}
        setSelectedMember={setSelectedMember}
        isCurrentUserAdmin={isCurrentUserAdmin}
        onRemove={handleRemoveMember}
        onMakeAdmin={handleMakeAdmin}
      />

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('profile:deleteGroup')}</DialogTitle>
            <DialogDescription>
              <Text className="text-center">
                {t('profile:deleteGroupConfirm')}
              </Text>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              {t('common:cancel')}
            </Button>
            <Button
              variant="outline"
              className="text-destructive border-destructive"
              onClick={() => {
                handleDeleteGroup()
                setDeleteDialogOpen(false)
              }}
            >
              {t('common:delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="relative flex flex-col pb-8 md:pb-16">
        <ClearBg />
        <Header
          title={t('profile:manageGroup')}
          arrowPositon="left"
          arrowTo={`/profile/groups/${groupId}`}
        />

        <div className="py-5 md:py-8 px-2.5 md:px-12  border-b">
          {isCurrentUserAdmin && (
            <Button
              variant="primary"
              className="w-full mb-4"
              onClick={() => setEditDialogOpen(true)}
            >
              {t('profile:editGroup')}
            </Button>
          )}

          <Input
            placeholder={t('profile:searchMembers')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-white border-none shadow-5"
            icon={<SearchIcon />}
          />
        </div>
        <div className="flex flex-col gap-6 px-4 md:px-12">
          {loadingProfiles ? (
            <div className="flex justify-center py-4">
              <LoadingSpinner />
            </div>
          ) : (
            <div className="flex flex-col">
              {filteredMembers.map((member) => (
                <MemberListItem
                  key={member.membership.userId}
                  member={member}
                  isCurrentUser={member.membership.userId === context.userId}
                  onSelect={() => setSelectedMember(member)}
                />
              ))}
            </div>
          )}

          {isCurrentUserAdmin && (
            <div className="mt-8 pt-6 border-t">
              <Text variant="h4" className="mb-2 text-black!">
                {t('profile:dangerZone')}
              </Text>
              <Text variant="small" className="mb-4" as="div">
                {t('profile:deleteGroupDescription')}
              </Text>
              <Button
                variant="outline"
                onClick={() => setDeleteDialogOpen(true)}
                className="w-full text-destructive border-destructive"
              >
                {t('profile:deleteGroup')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

interface MemberListItemProps {
  member: MemberWithProfile
  isCurrentUser: boolean
  onSelect: () => void
}

function MemberListItem({
  member,
  isCurrentUser,
  onSelect,
}: MemberListItemProps) {
  const { t } = useTranslation(['profile'])

  const { data: profileImages } = useImages({
    params: {
      resourceType: 'userdata',
      resourceId: member.user.id,
      fileName: member.user.profilePictureName || '',
    },
    enabled: !!member.user.profilePictureName,
  })

  const profileUrl = profileImages?.[0]?.signedUrl
  const isAdmin = member.membership.role === 'admin'

  return (
    <div className="flex items-center py-3 px-1.5 justify-between not-last:border-b">
      <div className="flex items-center gap-3">
        <div className="relative size-10 rounded-full bg-[#F7F7F7] overflow-hidden flex items-center justify-center">
          <ProfilePlaceholderIcon size="sm" />

          {profileUrl && (
            <img
              key={profileUrl}
              src={profileUrl}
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
              {member.user.name}
              {isCurrentUser}
            </Text>
            {isAdmin && (
              <span className="text-xs bg-accent px-2 py-0.5 rounded-full">
                {t('profile:adminBadge')}
              </span>
            )}
          </div>
        </div>
      </div>
      {!isCurrentUser && (
        <button onClick={onSelect}>
          <DotIcon />
        </button>
      )}
    </div>
  )
}
