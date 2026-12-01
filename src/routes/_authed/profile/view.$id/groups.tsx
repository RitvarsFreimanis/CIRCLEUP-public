import { Link, createFileRoute, useMatches } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'

import { Button } from '@/components/atoms/Button'
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogTitle,
} from '@/components/atoms/Dialog'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { useGroups } from '@/hooks/useGroups'
import { useImages } from '@/hooks/useImages'
import { useInvites } from '@/hooks/useInvites'

type Group = Schema['Group']['type']

export const Route = createFileRoute('/_authed/profile/view/$id/groups')({
    component: RouteComponent,
})

function RouteComponent() {
    const { t } = useTranslation(['profile', 'common'])
    const { id } = Route.useParams()
    const matches = useMatches()
    const context = matches[0].context

    const otherUser = id !== '0'
    const profileUserId = otherUser ? id : context.userId

    const [selectedGroup, setSelectedGroup] = useState<Group | null>(null)

    const { data: userGroups = [], isLoading: userGroupsLoading } = useGroups({
        filter: { creatorId: profileUserId },
    })

    const { data: myGroups = [], isLoading: myGroupsLoading } = useGroups({
        filter: { creatorId: context.userId },
    })

    const isLoading = userGroupsLoading || myGroupsLoading

    return (
        <div className="w-full bg-white px-4 py-6 md:px-12">
            <InviteToGroupDialog
                open={!!selectedGroup}
                onOpenChange={(open) => !open && setSelectedGroup(null)}
                group={selectedGroup}
                inviteeId={profileUserId}
                inviterId={context.userId}
            />

            <div className="flex flex-col gap-6">
                <div>
                    <Text variant="h4" mobileVariant="h3" className="text-black!">
                        {t('profile:groups')}
                    </Text>
                    <Text variant="small" className="text-gray-500">
                        {otherUser
                            ? t('profile:userGroupsDescription')
                            : t('profile:myGroupsDescription')}
                    </Text>
                </div>

                {isLoading ? (
                    <div className="flex justify-center py-8">
                        <LoadingSpinner />
                    </div>
                ) : userGroups.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3">
                        {userGroups.map((group) => (
                            <GroupCard key={group.id} group={group} />
                        ))}
                    </div>
                ) : (
                    <div className="rounded-2xl border bg-white p-5 text-center">
                        <Text variant="small" className="text-gray-500">
                            {t('common:noGroupsFound')}
                        </Text>
                    </div>
                )}

                {otherUser && myGroups.length > 0 && (
                    <div className="flex flex-col gap-3 pt-4">
                        <Text variant="ui-label" className="text-black!">
                            {t('profile:inviteToYourGroup')}
                        </Text>

                        <div className="flex gap-3 overflow-x-auto scrollbar-hide">
                            {myGroups.map((group) => (
                                <button
                                    key={group.id}
                                    type="button"
                                    onClick={() => setSelectedGroup(group)}
                                    className="shrink-0 rounded-full border bg-white px-4 py-2"
                                >
                                    <Text variant="small">{group.name}</Text>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}

function GroupCard({ group }: { group: Group }) {
    const { data: iconImages } = useImages({
        params: {
            resourceType: 'group',
            resourceId: group.id,
            fileName: group.iconFileName || '',
        },
        enabled: !!group.iconFileName,
    })

    const iconUrl = iconImages?.[0]?.signedUrl

    return (
        <Link
            to="/profile/groups/$groupId"
            params={{ groupId: group.id }}
            className="rounded-2xl border bg-white p-4 flex flex-col items-center gap-3 text-center"
        >
            <div className="size-20 rounded-full bg-gray-200 overflow-hidden flex items-center justify-center">
                {iconUrl ? (
                    <img src={iconUrl} alt={group.name} className="size-full object-cover" />
                ) : (
                    <Text variant="h4" className="text-gray-500">
                        {group.name?.charAt(0)?.toUpperCase()}
                    </Text>
                )}
            </div>

            <div>
                <Text variant="ui-label" className="text-black! line-clamp-2">
                    {group.name}
                </Text>
                {group.description && (
                    <Text variant="small" className="text-gray-500 line-clamp-2">
                        {group.description}
                    </Text>
                )}
            </div>
        </Link>
    )
}

function InviteToGroupDialog({
    open,
    onOpenChange,
    group,
    inviteeId,
    inviterId,
}: {
    open: boolean
    onOpenChange: (open: boolean) => void
    group: Group | null
    inviteeId: string
    inviterId: string
}) {
    const { t } = useTranslation(['profile', 'common'])
    const { createInviteAsync } = useInvites()
    const [isInviting, setIsInviting] = useState(false)

    if (!group) return null

    const handleInvite = async () => {
        setIsInviting(true)

        try {
            await createInviteAsync({
                inviterId,
                inviteeId,
                resourceType: 'group',
                resourceId: group.id,
                accessType: 'member',
                inviteData: { message: `Join ${group.name}` },
            })

            toast.success(t('profile:inviteSent'))
            onOpenChange(false)
        } catch (error) {
            console.error(error)
            toast.error(t('profile:failedSendInvite'))
        } finally {
            setIsInviting(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogTitle>{t('profile:inviteToGroup')}</DialogTitle>

                <Text className="text-center">
                    {t('profile:inviteUserToGroupConfirm', {
                        groupName: group.name,
                    })}
                </Text>

                <DialogFooter>
                    <Button variant="secondary" onClick={() => onOpenChange(false)}>
                        {t('common:cancel')}
                    </Button>
                    <Button onClick={handleInvite} disabled={isInviting}>
                        {isInviting ? t('common:loading') : t('profile:sendInvite')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}