import {
  Link,
  createFileRoute,
  useMatches,
  useRouter,
} from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { CalendarDays } from 'lucide-react'
import { generateHTML } from '@tiptap/html'
import { tiptapExtensions } from '@/utils/tiptapConfig'
import { getUrl } from 'aws-amplify/storage'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import L from 'leaflet'

import 'leaflet/dist/leaflet.css'

import { listAll } from '@/utils/amplifyUtils'

import type { Schema } from 'amplify/data/resource'
import { Icon } from '@/components/atoms/Icon'
import { Button } from '@/components/atoms/Button'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/Dialog'
import { ClearBg } from '@/components/organisms/ClearBg'
import { FeedPost } from '@/components/organisms/FeedPost'
import { Header } from '@/components/organisms/Header'
import { UserInviteDialog } from '@/components/organisms/UserInviteDialog'
import {
  useGroupMembers,
  useGroupMembership,
  useGroups,
  useJoinGroup,
  useManageGroupMember,
} from '@/hooks/useGroups'
import { useImages } from '@/hooks/useImages'
import { useStories } from '@/hooks/useStories'
import { StoryMoreDialog } from '@/components/organisms/StoryMoreDialog'
import { amplifyClient } from '@/utils/amplifyClient'
import { PublicEventCard } from '../../index'

type Story = Schema['Story']['type']
type GroupMember = Schema['GroupMember']['type']
type UserProfile = Schema['UserProfile']['type']

interface MemberWithProfile {
  membership: GroupMember
  user: UserProfile
}

export const Route = createFileRoute('/_authed/profile/groups/$groupId/')({
  component: RouteComponent,
})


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
  const queryClient = useQueryClient()
  const router = useRouter()
  const { t } = useTranslation(['profile', 'common', 'validation'])
  const { groupId } = Route.useParams()
  const matches = useMatches()
  const context = matches[0].context

  const [selectedStory, setSelectedStory] = useState<Story | null>(null)
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false)
  const [membersDialogOpen, setMembersDialogOpen] = useState(false)
  const [memberCount, setMemberCount] = useState(0)
  const [membersWithProfiles, setMembersWithProfiles] = useState<
    Array<MemberWithProfile>
  >([])

  const [groupEvents, setGroupEvents] = useState<
    Array<Schema['ChallengeGroupEvent']['type']>
  >([])

  const [eventsLoading, setEventsLoading] = useState(false)
  const [loadingProfiles, setLoadingProfiles] = useState(false)

  const { data: groups, isLoading: groupLoading } = useGroups({
    filter: { id: groupId },
  })
  const group = groups?.[0]

  const { data: membership, isLoading: isMembershipLoading } =
    useGroupMembership({ groupId })

  const { mutateAsync: joinGroupAsync, isPending: isJoining } = useJoinGroup()

  const { mutateAsync: manageGroupMemberAsync, isPending: isManaging } =
    useManageGroupMember()

  const { data: members } = useGroupMembers({
    filter: { groupId },
  })

  useEffect(() => {
    const typedMembers = (members || []) as Array<GroupMember>
    setMemberCount(typedMembers.length)
  }, [members])

  useEffect(() => {
    const loadProfiles = async () => {
      const typedMembers = (members || []) as Array<GroupMember>

      if (typedMembers.length === 0) {
        setMembersWithProfiles([])
        setLoadingProfiles(false)
        return
      }

      setLoadingProfiles(true)

      try {
        const profiles = await Promise.all(
          typedMembers.map(async (membership) => {
            const { data: user } = await amplifyClient.models.UserProfile.get({
              id: membership.userId,
            })

            return user ? { membership, user } : null
          }),
        )

        setMembersWithProfiles(
          profiles.filter(Boolean) as Array<MemberWithProfile>,
        )
      } catch (error) {
        console.error('Error loading group member profiles:', error)
      } finally {
        setLoadingProfiles(false)
      }
    }

    loadProfiles()
  }, [members])

  useEffect(() => {
    const loadEvents = async () => {
      setEventsLoading(true)

      try {
        const events = (await listAll(
          amplifyClient.models.ChallengeGroupEvent.list,
          {
            filter: {
              visibility: { eq: 'COMMUNITY_GROUP' },
              communityGroupId: { eq: groupId },
            },
          },
        )) as Array<Schema['ChallengeGroupEvent']['type']>

        const sorted = [...events].sort(
          (a, b) =>
            new Date(a.eventDateTime).getTime() -
            new Date(b.eventDateTime).getTime(),
        )

        setGroupEvents(sorted)
      } catch (error) {
        console.error('Failed to load group events:', error)
      } finally {
        setEventsLoading(false)
      }
    }

    loadEvents()
  }, [groupId])

  const { data: groupStories = [], isLoading: storiesLoading } = useStories({
    filter: { groupIds: [groupId] },
  })

  const { data: iconImages } = useImages({
    params: {
      resourceType: 'group',
      resourceId: groupId,
      fileName: group?.iconFileName || '',
    },
    enabled: !!group?.iconFileName,
  })

  const iconUrl = iconImages?.[0]?.signedUrl
  const isMember = !!membership
  const isAdmin = membership?.role === 'admin'

  const handleJoin = async () => {
    try {
      await joinGroupAsync({ groupId })
      toast.success(t('profile:joinedGroupSuccess'))
    } catch (error) {
      console.error(error)
    }
  }

  const handleLeave = async () => {
    try {
      await manageGroupMemberAsync({
        operation: 'LEAVE',
        groupId,
      })
      toast.success(t('profile:leftGroupSuccess'))
      queryClient.invalidateQueries({ queryKey: ['groups'] })
      queryClient.invalidateQueries({ queryKey: ['userGroups'] })
      router.navigate({
        to: '/profile/my-groups',
        search: {
          id: undefined,
        },
      })
    } catch (error) {
      console.error(error)
    }
  }

  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back()
      return
    }

    router.navigate({
      to: '/profile/my-groups',
      search: {
        id: undefined,
      },
    })
  }

  if (groupLoading || isMembershipLoading) {
    return (
      <div className="relative flex flex-col pb-8 md:pb-16">
        <ClearBg />
        <Header title={t('common:loading')} className="max-md:hidden" />
        <Header
          title={t('common:loading')}
          arrowPositon="left"
          arrowTo="/profile/my-groups"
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
      <UserInviteDialog
        open={inviteDialogOpen}
        onOpenChange={setInviteDialogOpen}
        resourceType="group"
        resourceId={groupId}
        resourceName={group.name}
        currentUserId={context.userId}
        currentUserCountry={context.userCountry}
      />

      <GroupMembersDialog
        open={membersDialogOpen}
        onOpenChange={setMembersDialogOpen}
        members={membersWithProfiles}
        isLoading={loadingProfiles}
      />

      <div className="relative flex flex-col pb-8 md:pb-16">
        <ClearBg />

        <button
          type="button"
          onClick={handleBack}
          className="flex gap-2.5 items-center absolute top-8 left-4 md:left-12 z-10"
        >
          <div className="bg-background rounded-full p-2 shadow-3">
            <Icon name="arrowLeft" />
          </div>
        </button>

        <div className="flex flex-col gap-6 md:px-12 pt-6">
          <div className="px-4 md:px-12 py-8 flex max-md:flex-col max-md:items-center gap-6 md:gap-8 border-b">
            <div className="relative size-20 md:size-46 rounded-full bg-[#F7F7F7] overflow-hidden flex items-center justify-center shrink-0">
              <GroupPlaceholderIcon size="lg" />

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

            <div className="flex flex-col w-full max-md:items-center">
              <Text variant="h3" className="text-black! mb-1">
                {group.name}
              </Text>

              <button
                type="button"
                onClick={() => setMembersDialogOpen(true)}
                className="mb-2"
              >
                <Text variant="small" className="text-gray-500 underline">
                  {t('profile:memberCount', { count: memberCount })}
                </Text>
              </button>

              {group.description && <Text>{group.description}</Text>}

              <div className="flex gap-3 mt-auto pt-8 w-full max-md:flex-wrap-reverse">
                {!isMember ? (
                  <Button onClick={handleJoin} disabled={isJoining}>
                    {isJoining ? t('common:loading') : t('profile:joinGroup')}
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      className="text-destructive"
                      onClick={handleLeave}
                      disabled={isManaging}
                    >
                      {isManaging
                        ? t('common:loading')
                        : t('profile:leaveGroup')}
                    </Button>

                    <Button onClick={() => setInviteDialogOpen(true)}>
                      {t('profile:inviteToGroup')}
                    </Button>

                    <Button
                      variant="secondary"
                      className="border-border"
                      onClick={() => setMembersDialogOpen(true)}
                    >
                      {t('profile:groupMembers')}
                    </Button>

                    {isAdmin && (
                      <Link
                        to="/profile/groups/$groupId/manage"
                        params={{ groupId }}
                        className="w-full"
                      >
                        <Button variant="secondary" className="border-border">
                          {t('profile:manageGroup')}
                        </Button>
                      </Link>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
          {eventsLoading ? (
            <div className="flex justify-center py-4">
              <LoadingSpinner />
            </div>
          ) : groupEvents.length > 0 ? (
            <div className="flex flex-col gap-4 md:px-16">
              <Text variant="h4" className="text-black! px-4 md:px-0">
                {t('challenges:events')}
              </Text>

              {groupEvents.map((event) => (
                <PublicEventCard
                  key={event.id}
                  event={event as any}
                  currentUserId={context.userId}
                  onChanged={() => window.location.reload()}
                />
              ))}
            </div>
          ) : null}
          {storiesLoading ? (
            <div className="flex justify-center py-4">
              <LoadingSpinner />
            </div>
          ) : groupStories.length > 0 ? (
            <div className="flex flex-col gap-6 md:px-16">
              {groupStories.map((story) => (
                <FeedPost
                  key={story.id}
                  story={story}
                  setSelectedStory={setSelectedStory}
                />
              ))}
            </div>
          ) : (
            <Text className="text-center">{t('common:noPostsFound')}</Text>
          )}
        </div>
      </div>

      <StoryMoreDialog
        selectedStory={selectedStory}
        setSelectedStory={setSelectedStory}
      />
    </>
  )
}

interface GroupMembersDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  members: Array<MemberWithProfile>
  isLoading: boolean
}

function GroupMembersDialog({
  open,
  onOpenChange,
  members,
  isLoading,
}: GroupMembersDialogProps) {
  const { t } = useTranslation(['profile'])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent >
        <DialogHeader>
          <DialogTitle>{t('profile:groupMembers')}</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center py-6">
            <LoadingSpinner />
          </div>
        ) : members.length > 0 ? (
          <div className="flex flex-col">
            {members.map((member) => (
              <GroupMemberListItem
                key={member.membership.userId}
                member={member}
                onOpenChange={onOpenChange}
              />
            ))}
          </div>
        ) : (
          <Text className="text-center">{t('profile:noMembersFound')}</Text>
        )}
      </DialogContent>
    </Dialog>
  )
}

function GroupMemberListItem({
  member,
  onOpenChange,
}: {
  member: MemberWithProfile
  onOpenChange: (open: boolean) => void
}) {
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
    <Link
      to="/profile/view/$id"
      params={{ id: member.user.id }}
      onClick={() => onOpenChange(false)}
      className="flex items-center py-3 px-1.5 justify-between not-last:border-b"
    >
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

        <div className="flex items-center gap-2">
          <Text variant="ui-label" className="text-black!">
            {member.user.name}
          </Text>

          {isAdmin && (
            <span className="text-xs bg-accent px-2 py-0.5 rounded-full">
              {t('profile:adminBadge')}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}