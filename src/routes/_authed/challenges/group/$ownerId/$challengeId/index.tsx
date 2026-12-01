import { createFileRoute, Link, useMatches } from '@tanstack/react-router'
import {
    Trash2,
    CheckSquare,
    CalendarDays,
    MapPin,
    Plus,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { uploadData, getUrl } from 'aws-amplify/storage'
import { MapContainer, Marker, Popup, TileLayer, useMapEvents } from 'react-leaflet'
import type { LatLng } from 'leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { generateHTML } from '@tiptap/html'
import type { JSONContent } from '@tiptap/react'
import { UserSearch } from '@/components/organisms/UserSearch'

import {
    Dialog,
    DialogContent,
    DialogTitle,
} from '@/components/atoms/Dialog'

import type { Schema } from 'amplify/data/resource'

import { ArticleEditor } from '@/components/organisms/admin/ArticleEditor'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { Header } from '@/components/organisms/Header'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import { useUserProfile } from '@/hooks/useUserProfile'
import { useImages } from '@/hooks/useImages'
import { useMapSettings, useStakeholders } from '@/hooks/useStakeholder'
import { tiptapExtensions } from '@/utils/tiptapConfig'
import { NewGroupTaskForm } from '@/components/organisms/NewGroupTaskForm'
import { useReportDialog } from '@/components/organisms/ReportDialog'



type Challenge = Schema['Challenge']['type']
type ChallengeParticipant = Schema['ChallengeParticipant']['type']
type ChallengeGroupMessage = Schema['ChallengeGroupMessage']['type']
type ChallengeGroupTodo = Schema['ChallengeGroupTodo']['type']
type ChallengeGroupEvent = Schema['ChallengeGroupEvent']['type']
type ChallengeGroupEventAttendee =
    Schema['ChallengeGroupEventAttendee']['type']
type UserProfile = Schema['UserProfile']['type']
type ChallengeGroupTodoAssignment =
    Schema['ChallengeGroupTodoAssignment']['type']

type ChallengeGroupTodoWithAssignments = ChallengeGroupTodo & {
    assignments?: Array<ChallengeGroupTodoAssignment>
}

type ParticipantWithProfile = ChallengeParticipant & {
    profile?: UserProfile | null
}

type EventWithAttendees = ChallengeGroupEvent & {
    attendees?: Array<ChallengeGroupEventAttendee>
}

type LocationTarget = 'todo' | 'event' | null

type GroupLocation = {
    type: 'MAP_POINT' | 'ONLINE'
    stakeholderId?: string | null
    lat?: number | null
    lon?: number | null
} | null

export const Route = createFileRoute(
    '/_authed/challenges/group/$ownerId/$challengeId/',
)({
    component: RouteComponent,
})



function RouteComponent() {
    const { t } = useTranslation(['common', 'profile', 'challenges', 'resources'])
    const { ownerId, challengeId } = Route.useParams()
    const matches = useMatches()
    const { userId, userCountry } = matches[0].context

    const [challenge, setChallenge] = useState<Challenge | null>(null)
    const [ownerProfile, setOwnerProfile] = useState<UserProfile | null>(null)
    const [participants, setParticipants] = useState<Array<ParticipantWithProfile>>([])

    const [todos, setTodos] = useState<Array<ChallengeGroupTodoWithAssignments>>([])
    const [events, setEvents] = useState<Array<EventWithAttendees>>([])
    const [loading, setLoading] = useState(true)
    const [openTodoMapId, setOpenTodoMapId] = useState<string | null>(null)
    const [openEventMapId, setOpenEventMapId] = useState<string | null>(null)
    const [taskDialogOpen, setTaskDialogOpen] = useState(false)
    const [eventFormOpen, setEventFormOpen] = useState(false)



    const [messageText, setMessageText] = useState('')
    const [messages, setMessages] = useState<Array<ChallengeGroupMessage>>([])
    const [sending, setSending] = useState(false)
    const fileInputRef = useRef<HTMLInputElement | null>(null)

    const [eventTitle, setEventTitle] = useState('')
    const [eventDateTime, setEventDateTime] = useState('')
    const [eventDescription, setEventDescription] = useState<JSONContent | null>(null)
    const [invitedUserIds, setInvitedUserIds] = useState<Array<string>>([])
    const [todoLocation, setTodoLocation] = useState<GroupLocation>(null)
    const [eventLocation, setEventLocation] = useState<GroupLocation>(null)
    const [eventVisibility, setEventVisibility] = useState<
        'CHALLENGE_GROUP' | 'PUBLIC' | 'COMMUNITY_GROUP'
    >('CHALLENGE_GROUP')

    const [selectedCommunityGroupId, setSelectedCommunityGroupId] = useState('')
    const [myCommunityGroups, setMyCommunityGroups] = useState<Array<Schema['Group']['type']>>([])
    const [locationPickerTarget, setLocationPickerTarget] =
        useState<LocationTarget>(null)

    const [draftLocation, setDraftLocation] = useState<GroupLocation>(null)



    const isOwner = userId === ownerId
    const ownerCountry = ((ownerProfile as any)?.country || userCountry || 'lv') as string
    const challengeCategory = challenge?.category || null

    const { data: stakeholders } = useStakeholders({
        filter: { country: ownerCountry },
        enabled: !!ownerCountry && !!challengeCategory,
    })

    const { data: mapSettings } = useMapSettings(ownerCountry)

    const publicMapPoints = useMemo(() => {

        return (stakeholders || [])
            .filter((st) => {
                if (!st.geoJson?.lat || !st.geoJson.lon) return false
                if (!challengeCategory) return true

                return Array.isArray(st.materialStreams)
                    ? st.materialStreams.includes(challengeCategory)
                    : false
            })
            .map((st) => ({
                id: st.id,
                name: st.name,
                description: st.description,
                lat: st.geoJson!.lat,
                lon: st.geoJson!.lon,
            }))
    }, [stakeholders, challengeCategory])

    const getStakeholderPoint = (stakeholderId?: string | null) => {
        if (!stakeholderId) return null

        return (
            publicMapPoints.find((point) => point.id === stakeholderId) || null
        )
    }

    const getItemsForPoint = (point: { id: string; lat: number; lon: number }) => {
        const pointTodos = todos.filter((todo) => {
            if (todo.stakeholderId) return todo.stakeholderId === point.id
            return todo.locationType === 'MAP_POINT' && todo.lat === point.lat && todo.lon === point.lon
        })

        const pointEvents = events.filter((event) => {
            if (event.stakeholderId) return event.stakeholderId === point.id
            return event.locationType === 'MAP_POINT' && event.lat === point.lat && event.lon === point.lon
        })

        return {
            pointTodos,
            pointEvents,
        }
    }

    const getItemLocationPoint = (item: {
        stakeholderId?: string | null
        lat?: number | null
        lon?: number | null
    }) => {
        if (item.stakeholderId) {
            return getStakeholderPoint(item.stakeholderId)
        }

        if (item.lat && item.lon) {
            return (
                publicMapPoints.find(
                    (point) =>
                        Math.abs(point.lat - item.lat!) < 0.00001 &&
                        Math.abs(point.lon - item.lon!) < 0.00001,
                ) || null
            )
        }

        return null
    }

    const initialCenter: [number, number] = mapSettings
        ? [mapSettings.startLat, mapSettings.startLon]
        : publicMapPoints.length > 0
            ? [publicMapPoints[0].lat, publicMapPoints[0].lon]
            : [56.9496, 24.1052]

    const initialZoom = mapSettings?.startZoom || 13

    const loadRoom = async () => {
        setLoading(true)

        try {
            const [{ data: challengeData }, { data: ownerData }] = await Promise.all([
                amplifyClient.models.Challenge.get({ id: challengeId }),
                amplifyClient.models.UserProfile.get({ id: ownerId }),
            ])

            setChallenge(challengeData)
            setOwnerProfile(ownerData)

            const participantRows = (await listAll(
                amplifyClient.models.ChallengeParticipant.list,
                {
                    filter: {
                        userId: { eq: ownerId },
                        challengeId: { eq: challengeId },
                        status: { eq: 'accepted' },
                    },
                },
            )) as Array<ChallengeParticipant>

            const participantRowsWithProfiles = await Promise.all(
                participantRows.map(async (row) => {
                    const { data: profile } = await amplifyClient.models.UserProfile.get({
                        id: row.participantId,
                    })

                    return {
                        ...row,
                        profile,
                    }
                }),
            )

            const canView =
                isOwner ||
                participantRowsWithProfiles.some((row) => row.participantId === userId)

            if (!canView) {
                toast.error(t('challenges:notPartOfChallengeGroup'))
                setParticipants([])
                setMessages([])
                setTodos([])
                setEvents([])
                return
            }

            setParticipants(participantRowsWithProfiles)

            const groupMemberships = (await listAll(
                amplifyClient.models.GroupMember.list,
                {
                    filter: {
                        userId: { eq: userId },
                    },
                },
            )) as Array<Schema['GroupMember']['type']>

            const loadedCommunityGroups = await Promise.all(
                groupMemberships.map(async (membership) => {
                    const { data: group } = await amplifyClient.models.Group.get({
                        id: membership.groupId,
                    })

                    return group
                }),
            )

            setMyCommunityGroups(
                loadedCommunityGroups.filter(Boolean) as Array<Schema['Group']['type']>,
            )

            const loadedMessages = (await listAll(
                amplifyClient.models.ChallengeGroupMessage.list,
                {
                    filter: {
                        ownerId: { eq: ownerId },
                        challengeId: { eq: challengeId },
                    },
                },
            )) as Array<ChallengeGroupMessage>

            setMessages(
                loadedMessages.sort(
                    (a, b) =>
                        new Date(a.createdAt || '').getTime() -
                        new Date(b.createdAt || '').getTime(),
                ),
            )

            const loadedTodos = (await listAll(
                amplifyClient.models.ChallengeGroupTodo.list,
                {
                    filter: {
                        ownerId: { eq: ownerId },
                        challengeId: { eq: challengeId },
                    },
                },
            )) as Array<ChallengeGroupTodo>

            const loadedTodoAssignments = (await listAll(
                amplifyClient.models.ChallengeGroupTodoAssignment.list,
                {},
            )) as Array<ChallengeGroupTodoAssignment>

            setTodos(
                loadedTodos
                    .map((todo) => ({
                        ...todo,
                        assignments: loadedTodoAssignments.filter(
                            (assignment) => assignment.todoId === todo.id,
                        ),
                    }))
                    .sort(
                        (a, b) =>
                            new Date(a.createdAt || '').getTime() -
                            new Date(b.createdAt || '').getTime(),
                    ),
            )

            const loadedEvents = (await listAll(
                amplifyClient.models.ChallengeGroupEvent.list,
                {
                    filter: {
                        ownerId: { eq: ownerId },
                        challengeId: { eq: challengeId },
                    },
                },
            )) as Array<ChallengeGroupEvent>

            const loadedAttendees = (await listAll(
                amplifyClient.models.ChallengeGroupEventAttendee.list,
                {},
            )) as Array<ChallengeGroupEventAttendee>

            setEvents(
                loadedEvents
                    .map((event) => ({
                        ...event,
                        attendees: loadedAttendees.filter(
                            (attendee) => attendee.eventId === event.id && attendee.attending,
                        ),
                    }))
                    .sort(
                        (a, b) =>
                            new Date(a.eventDateTime || '').getTime() -
                            new Date(b.eventDateTime || '').getTime(),
                    ),
            )
        } catch (error) {
            console.error('Failed to load challenge group:', error)
            toast.error(t('challenges:failedLoadChallengeGroup'))
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadRoom()
    }, [ownerId, challengeId, userId])

    const sendMessage = async (imagePath?: string) => {
        if (!messageText.trim() && !imagePath) return

        setSending(true)

        try {
            await amplifyClient.models.ChallengeGroupMessage.create({
                ownerId,
                challengeId,
                userId,
                text: messageText.trim() || null,
                imagePath: imagePath || null,
                createdAt: new Date().toISOString(),
            })

            setMessageText('')
            await loadRoom()
        } catch (error) {
            console.error('Failed to send message:', error)
            toast.error(t('challenges:failedSendMessage'))
        } finally {
            setSending(false)
        }
    }

    const uploadImageMessage = async (file: File) => {
        setSending(true)

        try {
            const path = `content/challenge-groups/${ownerId}/${challengeId}/chat/${crypto.randomUUID()}-${file.name}`

            await uploadData({
                path,
                data: file,
            }).result

            await sendMessage(path)
        } catch (error) {
            console.error('Failed to upload chat image:', error)
            toast.error(t('challenges:failedUploadImage'))
        } finally {
            setSending(false)
        }
    }

    const deleteMessage = async (message: ChallengeGroupMessage) => {
        const canDelete = isOwner || message.userId === userId
        if (!canDelete) return

        try {
            await amplifyClient.models.ChallengeGroupMessage.delete({
                id: message.id,
            })

            await loadRoom()
        } catch (error) {
            console.error('Failed to delete message:', error)
            toast.error(t('challenges:failedDeleteMessage'))
        }
    }




    const deleteTodo = async (todo: ChallengeGroupTodoWithAssignments) => {
        const canDelete = isOwner || todo.createdById === userId
        if (!canDelete) return

        try {
            await amplifyClient.models.ChallengeGroupTodo.delete({
                id: todo.id,
            })

            await loadRoom()
        } catch (error) {
            console.error('Failed to delete todo:', error)
            toast.error(t('challenges:failedDeleteTodo'))
        }
    }

    const createEvent = async () => {
        if (!eventTitle.trim()) {
            toast.error(t('challenges:eventTitleRequired'))
            return
        }

        if (!eventDateTime) {
            toast.error(t('challenges:eventDateRequired'))
            return
        }
        if (eventVisibility === 'COMMUNITY_GROUP' && !selectedCommunityGroupId) {
            toast.error(t('challenges:selectCommunityGroup'))
            return
        }

        try {
            const payload: any = {
                ownerId,
                challengeId,
                title: eventTitle.trim(),
                eventDateTime: new Date(eventDateTime).toISOString(),
                createdBy: userId,
                visibility: eventVisibility,
                communityGroupId:
                    eventVisibility === 'COMMUNITY_GROUP' ? selectedCommunityGroupId : null,
                createdAt: new Date().toISOString(),
            }

            if (eventDescription) {
                payload.description = JSON.stringify(eventDescription)

                const hasImages = JSON.stringify(eventDescription).includes('content/')

                if (hasImages) {
                    payload.imageModerationStatus = 'PENDING'

                }
            }

            if (eventLocation) {
                payload.locationType = eventLocation.type
                payload.stakeholderId = eventLocation.stakeholderId || null
                payload.lat = eventLocation.lat || null
                payload.lon = eventLocation.lon || null
            }

            const result = await amplifyClient.models.ChallengeGroupEvent.create(payload)

            if (result.errors?.length) {
                console.error('EVENT CREATE ERRORS', result.errors)
                toast.error(t('challenges:failedCreateEvent'))
                return
            }
            if (payload.imageModerationStatus === 'PENDING' && result.data?.id) {
                try {
                    await amplifyClient.mutations.moderateImage({
                        resourceType: 'ChallengeGroupEvent',
                        resourceId: result.data.id,
                    })
                } catch (e) {
                    console.error('Moderation trigger failed:', e)
                }
            }

            setEventTitle('')
            setEventDateTime('')
            setEventDescription(null)
            setEventLocation(null)
            setEventFormOpen(false)
            setEventVisibility('CHALLENGE_GROUP')
            setSelectedCommunityGroupId('')
            await loadRoom()

        } catch (error) {
            console.error('Failed to create event:', error)
            toast.error(t('challenges:failedCreateEvent'))
        }
    }

    const deleteEvent = async (event: ChallengeGroupEvent) => {
        const canDelete = isOwner || event.createdBy === userId
        if (!canDelete) return

        try {
            await amplifyClient.models.ChallengeGroupEvent.delete({
                id: event.id,
            })

            await loadRoom()
        } catch (error) {
            console.error('Failed to delete event:', error)
            toast.error(t('challenges:failedDeleteEvent'))
        }
    }
    const toggleEventAttendance = async (event: EventWithAttendees) => {
        const existing = event.attendees?.find(
            (attendee) => attendee.userId === userId,
        )

        try {
            if (existing) {
                await amplifyClient.models.ChallengeGroupEventAttendee.update({
                    eventId: event.id,
                    userId,
                    attending: false,
                    respondedAt: new Date().toISOString(),
                })
            } else {
                await amplifyClient.models.ChallengeGroupEventAttendee.create({
                    eventId: event.id,
                    userId,
                    attending: true,
                    respondedAt: new Date().toISOString(),
                })
            }

            await loadRoom()
        } catch (error) {
            console.error('Failed to update attendance:', error)
            toast.error(t('challenges:failedUpdateAttendance'))
        }
    }



    if (loading) {
        return (
            <div className="min-h-full bg-white">
                <Header arrowPositon="left" arrowTo="/challenges" />
                <div className="flex justify-center py-12">
                    <LoadingSpinner />
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-full bg-white pb-[calc(20rem+env(safe-area-inset-bottom))] md:pb-28">
            <Header
                arrowPositon="left"
                onArrowClick={() => {
                    window.location.href = `/challenges/${challengeId}/dashboard`
                }}
                title={challenge?.title || t('challenges:challengeGroup')}
            />

            <div className="px-4 md:px-12 pt-6 pb-20 md:py-6 flex flex-col gap-6 max-w-[920px] mx-auto">
                <section className="rounded-2xl border bg-white p-5 shadow-5 flex flex-col gap-4">
                    <div>
                        <Text variant="h3" className="text-black!">
                            {challenge?.title || t('challenges:challengeGroup')}
                        </Text>

                        <Text variant="small" className="text-gray-500">
                            {t('profile:owner')}: {ownerProfile?.name || ownerId}
                        </Text>
                    </div>



                    <div className="flex -space-x-2">
                        <ProfileAvatar userId={ownerId} profile={ownerProfile} isOwner />

                        {participants.map((participant) => (
                            <ProfileAvatar
                                key={participant.participantId}
                                userId={participant.participantId}
                                profile={participant.profile}
                            />
                        ))}

                    </div>
                    {isOwner && (
                        <div className="flex -space-x-2">

                            <UserSearch
                                excludeUserIds={[userId]}
                                selectedUserIds={invitedUserIds}
                                actionLabel={t('profile:invite')}
                                selectedActionLabel={t('profile:challengeInvitePending')}
                                onSelect={async (user) => {
                                    try {
                                        const result =
                                            await amplifyClient.mutations.manageChallengeParticipant({
                                                operation: 'INVITE',
                                                ownerId: userId,
                                                challengeId,
                                                participantId: user.id,
                                            })

                                        if (!result.data?.success) {
                                            throw new Error(result.data?.error || 'Failed to invite user')
                                        }

                                        setInvitedUserIds((prev) => [...prev, user.id])
                                        toast.success(t('profile:challengeInviteSent'))
                                    } catch (error) {
                                        console.error('Failed to invite user:', error)
                                        toast.error(t('profile:somethingWentWrong'))
                                    }
                                }}
                            />
                        </div>
                    )}
                </section>

                <section className="rounded-2xl border bg-white p-5 shadow-5 flex flex-col gap-4">
                    <div className="flex items-center gap-2">
                        <MapPin className="size-5" />
                        <Text variant="h4" className="text-black!">
                            {t('challenges:groupMap')}
                        </Text>
                    </div>

                    <div className="rounded-2xl overflow-hidden h-[360px] bg-gray-100">
                        <MapContainer
                            center={initialCenter}
                            zoom={initialZoom}
                            scrollWheelZoom
                            style={{ height: '100%', width: '100%' }}
                        >
                            <TileLayer
                                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />



                            {publicMapPoints.map((point) => {
                                const { pointTodos, pointEvents } = getItemsForPoint(point)

                                return (
                                    <Marker
                                        key={`public-${point.id}`}
                                        position={[point.lat, point.lon]}
                                        icon={publicMarkerIcon}
                                    >
                                        <Popup>
                                            <div className="max-w-[320px] space-y-3">
                                                <div className="flex flex-col gap-1">
                                                    <Text className="font-bold! !text-black">
                                                        {t('challenges:location')}: {point.name}
                                                    </Text>

                                                    <EventDescription description={point.description} />
                                                </div>

                                                {pointTodos.length > 0 && (
                                                    <div className="border-t pt-2">
                                                        <Text variant="small" className="font-bold! !text-black block mb-1">
                                                            {t('challenges:tasks')}:
                                                        </Text>

                                                        <div className="flex flex-col gap-1">
                                                            {pointTodos.map((todo) => (
                                                                <Text key={todo.id} variant="small" className="!text-gray-700 block">
                                                                    - {todo.title}
                                                                </Text>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {pointEvents.length > 0 && (
                                                    <div className="border-t pt-2">
                                                        <Text variant="small" className="font-bold! !text-black block mb-1">
                                                            {t('challenges:events')}:
                                                        </Text>

                                                        <div className="flex flex-col gap-1">
                                                            {pointEvents.map((event) => (
                                                                <Text key={event.id} variant="small" className="!text-gray-700 block">
                                                                    - {event.title}, {new Date(event.eventDateTime).toLocaleString()}
                                                                </Text>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </Popup>
                                    </Marker>
                                )
                            })}

                            {todos
                                .filter((todo) => todo.locationType === 'MAP_POINT' && todo.lat && todo.lon && !todo.stakeholderId)
                                .map((todo) => {
                                    const stakeholderPoint = getStakeholderPoint(todo.stakeholderId)

                                    return (
                                        <Marker
                                            key={`todo-${todo.id}`}
                                            position={[todo.lat!, todo.lon!]}
                                            icon={todoMarkerIcon}
                                        >
                                            <Popup>
                                                <div className="max-w-[300px] space-y-3">
                                                    <div>
                                                        <Text variant="small" className="font-bold! !text-black block mb-1">
                                                            {t('challenges:location')}:
                                                        </Text>

                                                        <Text className="font-bold! !text-black block">
                                                            {t('challenges:customMapLocation')}
                                                        </Text>
                                                    </div>

                                                    <div className="border-t pt-2">
                                                        <Text variant="small" className="font-bold! !text-black block mb-1">
                                                            {t('challenges:tasks')}:
                                                        </Text>

                                                        <Text variant="small" className="!text-gray-700 block">
                                                            - {todo.title}
                                                        </Text>
                                                    </div>
                                                </div>
                                            </Popup>
                                        </Marker>
                                    )
                                })}

                            {events
                                .filter((event) => event.locationType === 'MAP_POINT' && event.lat && event.lon && !event.stakeholderId)
                                .map((event) => {
                                    const stakeholderPoint = getStakeholderPoint(event.stakeholderId)

                                    return (
                                        <Marker
                                            key={`event-${event.id}`}
                                            position={[event.lat!, event.lon!]}
                                            icon={eventMarkerIcon}
                                        >
                                            <Popup>
                                                <div className="max-w-[300px] space-y-3">
                                                    <div>
                                                        <Text variant="small" className="font-bold! !text-black block mb-1">
                                                            {t('challenges:location')}:
                                                        </Text>

                                                        <Text className="font-bold! !text-black block">
                                                            {t('challenges:customMapLocation')}
                                                        </Text>
                                                    </div>

                                                    <div className="border-t pt-2">
                                                        <Text variant="small" className="font-bold! !text-black block mb-1">
                                                            {t('challenges:events')}:
                                                        </Text>

                                                        <Text variant="small" className="!text-gray-700 block">
                                                            - {event.title}, {new Date(event.eventDateTime).toLocaleString()}
                                                        </Text>

                                                        <EventDescription description={event.description} />
                                                    </div>
                                                </div>
                                            </Popup>
                                        </Marker>
                                    )
                                })}
                        </MapContainer>
                    </div>
                    <Text variant="small" className="text-gray-500">
                        {t('challenges:groupMapDescription')}
                    </Text>
                </section>

                <section className="rounded-2xl border bg-white p-5 shadow-5 flex flex-col gap-4">


                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <CheckSquare className="size-5" />
                            <Text variant="h4" className="text-black!">
                                {t('challenges:groupTodo')}
                            </Text>
                        </div>

                        <Button
                            variant="secondary"
                            className="rounded-full border-border w-fit text-black"
                            onClick={() => setTaskDialogOpen(true)}
                        >
                            <Plus className="size-4" />
                            {t('resources:addTask')}
                        </Button>
                    </div>

                    <div className="flex flex-col gap-2">
                        {todos.length === 0 && (
                            <Text variant="small" className="text-gray-500">
                                {t('challenges:noTasksYet')}
                            </Text>
                        )}

                        {todos.map((todo) => (
                            <TodoRow
                                key={todo.id}
                                todo={todo}
                                locationPoint={getItemLocationPoint(todo)}
                                isOpen={openTodoMapId === todo.id}
                                isOwner={isOwner}
                                currentUserId={userId}
                                initialCenter={initialCenter}
                                initialZoom={initialZoom}
                                onDelete={() => deleteTodo(todo)}
                                onOpenMap={() =>
                                    setOpenTodoMapId(openTodoMapId === todo.id ? null : todo.id)
                                }
                            />
                        ))}
                    </div>
                </section>

                <section className="rounded-2xl border bg-white p-5 shadow-5 flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <CalendarDays className="size-5" />
                            <Text variant="h4" className="text-black!">
                                {t('challenges:events')}
                            </Text>
                        </div>

                        <Button
                            variant="secondary"
                            className="rounded-full border-border w-fit text-black"
                            onClick={() => setEventFormOpen((prev) => !prev)}
                        >
                            <Plus className="size-4" />
                            {t('challenges:createEvent')}
                        </Button>
                    </div>

                    {eventFormOpen && (
                        <div className="flex flex-col gap-3 rounded-2xl bg-gray-50 p-4">
                            <Input
                                value={eventTitle}
                                onChange={(e) => setEventTitle(e.target.value)}
                                placeholder={t('challenges:eventTitle')}
                            />

                            <Input
                                type="datetime-local"
                                value={eventDateTime}
                                onChange={(e) => setEventDateTime(e.target.value)}
                            />

                            <ArticleEditor
                                content={eventDescription}
                                onChange={setEventDescription}
                                contentStorageKey={`challenge-group-event-${ownerId}-${challengeId}`}
                            />
                            <div className="flex flex-col gap-2 rounded-2xl bg-white p-3 border">
                                <Text variant="small" className="font-medium! text-black!">
                                    {t('challenges:eventVisibility')}
                                </Text>

                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        variant={eventVisibility === 'CHALLENGE_GROUP' ? 'primary' : 'secondary'}
                                        onClick={() => {
                                            setEventVisibility('CHALLENGE_GROUP')
                                            setSelectedCommunityGroupId('')
                                        }}
                                    >
                                        {t('challenges:onlyChallengeGroup')}
                                    </Button>

                                    <Button
                                        variant={eventVisibility === 'PUBLIC' ? 'primary' : 'secondary'}
                                        onClick={() => {
                                            setEventVisibility('PUBLIC')
                                            setSelectedCommunityGroupId('')
                                        }}
                                    >
                                        {t('challenges:publicEvent')}
                                    </Button>

                                    <Button
                                        variant={eventVisibility === 'COMMUNITY_GROUP' ? 'primary' : 'secondary'}
                                        onClick={() => setEventVisibility('COMMUNITY_GROUP')}
                                    >
                                        {t('challenges:publishToCommunityGroup')}
                                    </Button>
                                </div>

                                {eventVisibility === 'COMMUNITY_GROUP' && (
                                    <select
                                        value={selectedCommunityGroupId}
                                        onChange={(e) => setSelectedCommunityGroupId(e.target.value)}
                                        className="rounded-xl border px-3 py-2 text-sm"
                                    >
                                        <option value="">
                                            {t('challenges:selectCommunityGroup')}
                                        </option>

                                        {myCommunityGroups.map((group) => (
                                            <option key={group.id} value={group.id}>
                                                {group.name}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    variant={eventLocation ? 'primary' : 'secondary'}
                                    onClick={() => {
                                        setDraftLocation(eventLocation)
                                        setLocationPickerTarget('event')
                                    }}
                                >
                                    <MapPin className="size-4" />
                                    {eventLocation
                                        ? t('challenges:locationAdded')
                                        : t('challenges:addLocation')}
                                </Button>

                                <Button onClick={createEvent}>
                                    <Plus className="size-4" />
                                    {t('challenges:createEvent')}
                                </Button>

                                <Button
                                    variant="secondary"
                                    onClick={() => {
                                        setEventFormOpen(false)
                                        setEventTitle('')
                                        setEventDateTime('')
                                        setEventDescription(null)
                                        setEventLocation(null)
                                    }}
                                >
                                    {t('common:cancel')}
                                </Button>
                            </div>
                        </div>
                    )}

                    <div className="flex flex-col gap-3">
                        {events.length === 0 && (
                            <Text variant="small" className="text-gray-500">
                                {t('challenges:noEventsYet')}
                            </Text>
                        )}

                        {events.map((event) => (
                            <EventCard
                                key={event.id}
                                event={event}
                                locationPoint={getItemLocationPoint(event)}
                                isOpen={openEventMapId === event.id}
                                participants={participants}
                                ownerProfile={ownerProfile}
                                ownerId={ownerId}
                                currentUserId={userId}
                                isOwner={isOwner}
                                initialCenter={initialCenter}
                                initialZoom={initialZoom}
                                onToggleAttendance={() => toggleEventAttendance(event)}
                                onDelete={() => deleteEvent(event)}
                                onOpenMap={() =>
                                    setOpenEventMapId(openEventMapId === event.id ? null : event.id)
                                }
                            />
                        ))}
                    </div>
                </section>
                {/*
                <section className="rounded-2xl border bg-white p-5 shadow-5 flex flex-col gap-4">
                    <Text variant="h4" className="text-black!">
                        {t('challenges:chat')}
                    </Text>

                    <div className="flex flex-col gap-3 max-h-[480px] overflow-y-auto pr-1">
                        {messages.length === 0 && (
                            <Text variant="small" className="text-gray-500">
                                {t('challenges:noMessagesYet')}
                            </Text>
                        )}

                        {messages.map((message) => (
                            <ChatBubble
                                key={message.id}
                                message={message}
                                currentUserId={userId}
                                canDelete={isOwner || message.userId === userId}
                                onDelete={() => deleteMessage(message)}
                            />
                        ))}
                    </div>

                    <div className="flex items-center gap-2 border-t pt-3">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                                const file = e.target.files?.[0]
                                if (file) uploadImageMessage(file)
                                e.target.value = ''
                            }}
                        />

                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={sending}
                            className="rounded-full border bg-white p-2"
                        >
                            <ImagePlus className="size-5" />
                        </button>

                        <Input
                            value={messageText}
                            onChange={(e) => setMessageText(e.target.value)}
                            placeholder={t('challenges:writeMessage')}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault()
                                    sendMessage()
                                }
                            }}
                        />

                        <button
                            type="button"
                            disabled={sending || !messageText.trim()}
                            onClick={() => sendMessage()}
                            className="rounded-full bg-primary p-2 disabled:opacity-50"
                        >
                            <Send className="size-5 text-white" />
                        </button>
                    </div>
                </section>
*/}
                <section className="rounded-2xl border bg-white p-5 shadow-5 flex flex-col gap-4">
                    <Text variant="h4" className="text-black!">
                        {t('challenges:chat')}
                    </Text>

                    <div className="flex flex-col items-center justify-center py-12 rounded-2xl bg-gray-50 border border-dashed">
                        <Text
                            variant="h3"
                            className="text-gray-400! mb-2"
                        >
                            💬
                        </Text>

                        <Text className="font-medium text-black!">
                            {t('common:comingSoon')}
                        </Text>

                        <Text
                            variant="small"
                            className="text-gray-500 text-center max-w-[300px]"
                        >
                            {t('challenges:chatComingSoon')}
                        </Text>
                    </div>
                </section>
            </div>

            <NewGroupTaskForm
                open={taskDialogOpen}
                onClose={() => setTaskDialogOpen(false)}
                ownerId={ownerId}
                challengeId={challengeId}
                currentUserId={userId}
                participants={participants}
                ownerCountry={ownerCountry}
                location={todoLocation}
                onPickLocation={() => {
                    setDraftLocation(todoLocation)
                    setLocationPickerTarget('todo')
                }}
                onClearLocation={() => setTodoLocation(null)}
                onCreated={async () => {
                    setTaskDialogOpen(false)
                    setTodoLocation(null)
                    await loadRoom()
                }}
            />


            <LocationPickerModal
                open={!!locationPickerTarget}
                title={
                    locationPickerTarget === 'todo'
                        ? t('challenges:selectTodoLocation')
                        : t('challenges:selectEventLocation')
                }
                initialCenter={initialCenter}
                initialZoom={initialZoom}
                publicMapPoints={publicMapPoints}
                draftLocation={draftLocation}
                onDraftLocationChange={setDraftLocation}
                onCancel={() => {
                    setLocationPickerTarget(null)
                    setDraftLocation(null)
                }}
                onConfirm={() => {
                    if (!draftLocation || !locationPickerTarget) return

                    if (locationPickerTarget === 'todo') {
                        setTodoLocation(draftLocation)
                        toast.success(t('challenges:todoLocationSelected'))
                    }

                    if (locationPickerTarget === 'event') {
                        setEventLocation(draftLocation)
                        toast.success(t('challenges:eventLocationSelected'))
                    }

                    setLocationPickerTarget(null)
                    setDraftLocation(null)
                }}
            />
        </div>
    )
}

function MapClickHandler({
    onMapClick,
}: {
    onMapClick: (latlng: LatLng) => void
}) {
    useMapEvents({
        click: (e) => onMapClick(e.latlng),
    })

    return null
}

function LocationPickerModal({
    open,
    title,
    initialCenter,
    initialZoom,
    publicMapPoints,
    draftLocation,
    onDraftLocationChange,
    onCancel,
    onConfirm,
}: {
    open: boolean
    title: string
    initialCenter: [number, number]
    initialZoom: number
    publicMapPoints: Array<{
        id: string
        name: string
        lat: number
        lon: number
    }>
    draftLocation: GroupLocation
    onDraftLocationChange: (location: GroupLocation) => void
    onCancel: () => void
    onConfirm: () => void
}) {
    const { t } = useTranslation(['common', 'challenges'])

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onCancel()}>
            <DialogContent className="p-0 overflow-hidden max-w-[920px] max-h-[85vh] flex flex-col">
                <div className="p-5 border-b">
                    <DialogTitle>{title}</DialogTitle>

                    <Text variant="small" className="text-gray-500 mt-1">
                        {t('challenges:clickMapToChooseLocation')}
                    </Text>
                </div>

                <div className="h-[45vh] min-h-[280px] bg-gray-100">
                    <MapContainer
                        center={
                            draftLocation?.type === 'MAP_POINT' && draftLocation.lat && draftLocation.lon
                                ? [draftLocation.lat, draftLocation.lon]
                                : initialCenter
                        }
                        zoom={initialZoom}
                        scrollWheelZoom
                        style={{ height: '100%', width: '100%' }}
                    >
                        <TileLayer
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />

                        <MapClickHandler
                            onMapClick={(latlng) => {
                                onDraftLocationChange({
                                    type: 'MAP_POINT',
                                    stakeholderId: null,
                                    lat: latlng.lat,
                                    lon: latlng.lng,
                                })
                            }}
                        />

                        {publicMapPoints.map((point) => (
                            <Marker
                                key={point.id}
                                position={[point.lat, point.lon]}
                                icon={publicMarkerIcon}
                                eventHandlers={{
                                    click: () => {
                                        onDraftLocationChange({
                                            type: 'MAP_POINT',
                                            stakeholderId: point.id,
                                            lat: point.lat,
                                            lon: point.lon,
                                        })
                                    },
                                }}
                            >
                                <Popup>
                                    <Text className="font-semibold">{point.name}</Text>
                                </Popup>
                            </Marker>
                        ))}

                        {draftLocation?.type === 'MAP_POINT' && draftLocation.lat && draftLocation.lon && (
                            <Marker
                                position={[draftLocation.lat, draftLocation.lon]}
                                icon={selectedLocationMarkerIcon}
                            >
                                <Popup>
                                    <Text className="font-semibold">
                                        {t('challenges:selectedLocation')}
                                    </Text>
                                </Popup>
                            </Marker>
                        )}
                    </MapContainer>
                </div>

                <div className="p-5 border-t flex flex-col md:flex-row gap-2 md:justify-end shrink-0">
                    <Button
                        variant={draftLocation?.type === 'ONLINE' ? 'primary' : 'secondary'}
                        onClick={() =>
                            onDraftLocationChange({
                                type: 'ONLINE',
                                stakeholderId: null,
                                lat: null,
                                lon: null,
                            })
                        }
                    >
                        {t('challenges:online')}
                    </Button>
                    <Button variant="secondary" onClick={onCancel}>

                        {t('common:cancel')}
                    </Button>

                    <Button disabled={!draftLocation} onClick={onConfirm}>
                        {t('challenges:setLocation')}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}

const publicMarkerIcon = L.divIcon({
    className: 'challenge-group-public-marker',
    html: `<div style="width:14px;height:14px;border-radius:9999px;background:#0f766e;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,.25);"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
})

const todoMarkerIcon = L.divIcon({
    className: 'challenge-group-todo-marker',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#f59e0b;border:3px solid white;box-shadow:0 2px 10px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;color:white;font-weight:700;">✓</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
})

const eventMarkerIcon = L.divIcon({
    className: 'challenge-group-event-marker',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#8b5cf6;border:3px solid white;box-shadow:0 2px 10px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;color:white;font-weight:700;">●</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
})

const selectedLocationMarkerIcon = L.divIcon({
    className: 'challenge-group-selected-location-marker',
    html: `<div style="width:34px;height:34px;border-radius:9999px;background:#ef4444;border:4px solid white;box-shadow:0 3px 14px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;color:white;font-weight:800;">📍</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
})

function TodoRow({
    todo,
    locationPoint,
    isOpen,
    isOwner,
    currentUserId,
    initialCenter,
    initialZoom,
    onDelete,
    onOpenMap,
}: {
    todo: ChallengeGroupTodoWithAssignments
    locationPoint?: any | null
    isOpen: boolean
    isOwner: boolean
    currentUserId: string
    initialCenter: [number, number]
    initialZoom: number
    onDelete: () => void
    onOpenMap: () => void
}) {
    const { t } = useTranslation(['challenges', 'common'])
    const canDelete = isOwner || todo.createdById === currentUserId
    const hasMap = todo.locationType === 'MAP_POINT' && todo.lat && todo.lon

    return (
        <div className="rounded-xl bg-gray-50 px-3 py-2">
            <div className="flex items-start justify-between gap-3">


                <button
                    type="button"
                    onClick={onOpenMap}
                    className="min-w-0 flex-1 text-left"
                >
                    <Text
                        variant="small"
                        className="!text-black font-medium!"
                    >
                        {todo.title || '-'}
                    </Text>

                    <div className="mt-1 flex flex-wrap gap-1">
                        {todo.locationType === 'ONLINE' && (
                            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
                                {t('challenges:online')}
                            </span>
                        )}

                        {hasMap && (
                            <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs text-green-700">
                                {locationPoint?.name || t('challenges:customMapLocation')}
                            </span>
                        )}

                        {!todo.locationType && (
                            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
                                {t('challenges:noLocation')}
                            </span>
                        )}
                    </div>
                </button>

                {canDelete && (
                    <button type="button" onClick={onDelete} className="shrink-0">
                        <Trash2 className="size-4 text-gray-400" />
                    </button>
                )}
            </div>

            {isOpen && (
                <div className="mt-3">
                    {hasMap && (
                        <LocationPreviewMap
                            title={locationPoint?.name || t('challenges:customMapLocation')}
                            description={locationPoint?.description}
                            taskTitle={todo.title}
                            lat={todo.lat}
                            lon={todo.lon}
                            initialCenter={initialCenter}
                            initialZoom={initialZoom}
                        />
                    )}

                    <div className="mt-3">
                        <Link
                            to="/challenges/group/$ownerId/$challengeId/tasks/$todoId"
                            params={{
                                ownerId: todo.ownerId,
                                challengeId: todo.challengeId,
                                todoId: todo.id,
                            }}
                        >
                            <Button className="w-full">
                                {t('challenges:openTask')}
                            </Button>
                        </Link>
                    </div>
                </div>
            )}
        </div>
    )
}

function EventCard({
    event,
    locationPoint,
    isOpen,
    participants,
    ownerProfile,
    ownerId,
    currentUserId,
    isOwner,
    initialCenter,
    initialZoom,
    onToggleAttendance,
    onDelete,
    onOpenMap,
}: {
    event: EventWithAttendees
    locationPoint?: any | null
    isOpen: boolean
    participants: Array<ParticipantWithProfile>
    ownerProfile?: UserProfile | null
    ownerId: string
    currentUserId: string
    isOwner: boolean
    initialCenter: [number, number]
    initialZoom: number
    onToggleAttendance: () => void
    onDelete: () => void
    onOpenMap: () => void
}) {
    const { t } = useTranslation(['challenges', 'common'])
    const { open } = useReportDialog()
    const attending = event.attendees?.some((attendee) => attendee.userId === currentUserId)
    const canDelete = isOwner || event.createdBy === currentUserId
    const hasMap = event.locationType === 'MAP_POINT' && event.lat && event.lon

    const allProfiles = [
        { userId: ownerId, profile: ownerProfile },
        ...participants.map((participant) => ({
            userId: participant.participantId,
            profile: participant.profile,
        })),
    ]

    const attendeesWithProfiles = (event.attendees || []).map((attendee) => ({
        ...attendee,
        profile: allProfiles.find((profile) => profile.userId === attendee.userId)?.profile,
    }))

    return (
        <div className="rounded-xl bg-gray-50 px-3 py-2">
            <div className="flex items-start justify-between gap-3">
                <button
                    type="button"
                    onClick={onOpenMap}
                    className="min-w-0 flex-1 text-left"
                >
                    <Text className="text-black! font-bold!">
                        {event.title}
                    </Text>

                    <Text variant="small" className="text-gray-500">
                        {new Date(event.eventDateTime).toLocaleString()}
                    </Text>

                    <div className="mt-1 flex flex-wrap gap-1">
                        {event.locationType === 'ONLINE' && (
                            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
                                {t('challenges:online')}
                            </span>
                        )}

                        {hasMap && (
                            <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs text-green-700">
                                {locationPoint?.name || t('challenges:customMapLocation')}
                            </span>
                        )}

                        {!event.locationType && (
                            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
                                {t('challenges:noLocation')}
                            </span>
                        )}
                    </div>
                </button>

                {canDelete && (
                    <button type="button" onClick={onDelete}>
                        <Trash2 className="size-4 text-gray-400" />
                    </button>
                )}
            </div>



            {isOpen && (
                <div className="mt-3 flex flex-col gap-3">
                    {hasMap && (
                        <LocationPreviewMap
                            title={locationPoint?.name || t('challenges:customMapLocation')}
                            description={locationPoint?.description}
                            eventTitle={event.title}
                            eventDateTime={event.eventDateTime}
                            eventDescription={event.description}
                            lat={event.lat}
                            lon={event.lon}
                            initialCenter={initialCenter}
                            initialZoom={initialZoom}
                        />
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant={attending ? 'primary' : 'secondary'}
                            onClick={onToggleAttendance}
                        >
                            {attending ? t('challenges:attending') : t('challenges:iWillAttend')}
                        </Button>

                        {event.createdBy !== currentUserId && (
                            <Button
                                variant="tertriary"
                                onClick={() => open(event.id, 'event')}
                            >
                                {t('common:report')}
                            </Button>
                        )}

                        {attendeesWithProfiles.length > 0 && (
                            <div className="flex -space-x-2">
                                {attendeesWithProfiles.map((attendee) => (
                                    <ProfileAvatar
                                        key={attendee.userId}
                                        userId={attendee.userId}
                                        profile={attendee.profile}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}


        </div>
    )
}

function LocationPreviewMap({
    title,
    description,
    taskTitle,
    eventTitle,
    eventDateTime,
    eventDescription,
    lat,
    lon,
    initialZoom,
}: {
    title: string
    description?: any
    taskTitle?: string
    eventTitle?: string
    eventDateTime?: string
    eventDescription?: any
    lat?: number | null
    lon?: number | null
    initialCenter: [number, number]
    initialZoom: number
}) {
    const { t } = useTranslation(['common', 'challenges'])

    if (!lat || !lon) {
        return null
    }

    return (
        <div className="overflow-hidden rounded-2xl border bg-white">
            <div className="space-y-3 p-3 border-b">
                <div>
                    <Text variant="small" className="font-bold! text-black! uppercase tracking-wide">
                        {t('challenges:location')}:
                    </Text>
                    <Text className="font-bold! text-black!">{title}</Text>
                    <EventDescription description={description} />
                </div>



                {taskTitle && (
                    <div className="border-t pt-3">
                        <Text variant="small" className="font-bold! !text-black block mb-1">
                            {t('challenges:tasks')}:
                        </Text>

                        <Text variant="small" className="!text-gray-700 block">
                            - {taskTitle}
                        </Text>
                    </div>
                )}

                {eventTitle && (
                    <div className="border-t pt-3">
                        <Text variant="small" className="font-bold! !text-black block mb-1">
                            {t('challenges:events')}:
                        </Text>

                        <div className="flex flex-col gap-1">
                            <Text variant="small" className="!text-gray-700 block">
                                - {eventTitle}
                            </Text>

                            {eventDateTime && (
                                <Text variant="small" className="!text-gray-500 block">
                                    {new Date(eventDateTime).toLocaleString()}
                                </Text>
                            )}

                            <EventDescription description={eventDescription} />
                        </div>
                    </div>
                )}
            </div>

            <div className="h-[240px]">
                <MapContainer
                    center={[lat, lon]}
                    zoom={initialZoom || 15}
                    scrollWheelZoom={false}
                    style={{ height: '100%', width: '100%' }}
                >
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />

                    <Marker position={[lat, lon]} icon={selectedLocationMarkerIcon}>
                        <Popup>
                            <Text className="font-semibold">{title}</Text>
                        </Popup>
                    </Marker>
                </MapContainer>
            </div>
        </div>
    )
}

function EventDescription({ description }: { description?: any }) {
    const [html, setHtml] = useState('')

    useEffect(() => {
        let cancelled = false

        const loadHtml = async () => {
            if (!description) {
                setHtml('')
                return
            }

            try {
                const parsed =
                    typeof description === 'string' ? JSON.parse(description) : description

                const rawHtml = generateHTML(parsed, tiptapExtensions)
                const resolvedHtml = await resolveImageUrlsFromHtml(rawHtml)

                if (!cancelled) setHtml(resolvedHtml)
            } catch {
                if (!cancelled) setHtml('')
            }
        }

        loadHtml()

        return () => {
            cancelled = true
        }
    }, [description])

    if (!html) return null

    return (
        <div
            className="text-sm text-gray-700 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg"
            dangerouslySetInnerHTML={{ __html: html }}
        />
    )
}

async function resolveImageUrlsFromHtml(html: string): Promise<string> {
    if (!html) return ''

    const parser = new DOMParser()
    const doc = parser.parseFromString(html, 'text/html')
    const images = Array.from(doc.querySelectorAll('img'))

    await Promise.all(
        images.map(async (img) => {
            const src = img.getAttribute('src')
            const title = img.getAttribute('title')
            const dataPath = img.getAttribute('data-path')
            const storagePath = [src, title, dataPath].find((value) =>
                value?.startsWith('content/'),
            )

            if (!storagePath) return

            try {
                const { url } = await getUrl({ path: storagePath })
                img.setAttribute('src', url.toString())
            } catch (error) {
                console.error('Failed to resolve event image:', error)
            }
        }),
    )

    return doc.body.innerHTML
}

function ProfileAvatar({
    userId,
    profile,
    isOwner = false,
}: {
    userId: string
    profile?: UserProfile | null
    isOwner?: boolean
}) {
    const displayName = profile?.name || 'User'

    const { data: images } = useImages({
        params: {
            resourceType: 'userdata',
            resourceId: userId,
            fileName: profile?.profilePictureName || '',
        },
        enabled: !!profile?.profilePictureName,
    })

    const imageUrl = images?.[0]?.signedUrl

    return (
        <Link
            to="/profile/view/$id"
            params={{ id: userId }}
            className="size-10 rounded-full bg-gray-200 overflow-hidden border-2 border-white flex items-center justify-center"
            title={displayName}
        >
            {imageUrl ? (
                <img src={imageUrl} alt={displayName} className="size-full object-cover" />
            ) : (
                <Text variant="small" className="text-gray-500">
                    {isOwner ? '★' : displayName.charAt(0).toUpperCase()}
                </Text>
            )}
        </Link>
    )
}

function ChatBubble({
    message,
    currentUserId,
    canDelete,
    onDelete,
}: {
    message: ChallengeGroupMessage
    currentUserId: string
    canDelete: boolean
    onDelete: () => void
}) {
    const isMine = message.userId === currentUserId
    const { t } = useTranslation(['common', 'challenges'])

    const { data: userProfiles = [] } = useUserProfile({
        filter: { id: message.userId },
    })

    const user = userProfiles?.[0]
    console.log('check', user)

    const { data: images } = useImages({
        params: {
            resourceType: 'userdata',
            resourceId: message.userId,
            fileName: user?.profilePictureName || '',
        },
        enabled: !!user?.profilePictureName,
    })

    const avatarUrl = images?.[0]?.signedUrl
    const [chatImageUrl, setChatImageUrl] = useState<string | null>(null)

    useEffect(() => {
        const loadChatImage = async () => {
            if (!message.imagePath) {
                setChatImageUrl(null)
                return
            }

            try {
                const { url } = await getUrl({ path: message.imagePath })
                setChatImageUrl(url.toString())
            } catch (error) {
                console.error('Failed to load chat image:', error)
                setChatImageUrl(null)
            }
        }

        loadChatImage()
    }, [message.imagePath])

    return (
        <div className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}>
            {!isMine && (
                <Link
                    to="/profile/view/$id"
                    params={{ id: message.userId }}
                    className="size-7 rounded-full bg-gray-200 overflow-hidden shrink-0"
                >
                    {avatarUrl ? (
                        <img
                            src={avatarUrl}
                            alt={user?.name || t('userImage')}
                            className="size-full object-cover"
                        />
                    ) : null}
                </Link>
            )}

            <div className={`max-w-[78%] flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                <Text variant="small" className="text-gray-400 text-xs mb-0.5 px-2">
                    {user?.name || t('user')}
                </Text>

                <div
                    className={`rounded-2xl px-3 py-2 ${isMine ? 'rounded-br-md bg-primary text-white' : 'rounded-bl-md bg-gray-100'
                        }`}
                >
                    {message.text && (
                        <Text variant="small" className={isMine ? 'text-white!' : 'text-black!'}>
                            {message.text}
                        </Text>
                    )}

                    {chatImageUrl && (
                        <img
                            src={chatImageUrl}
                            alt={t('challenges:chatImage')}
                            className="mt-2 max-w-full rounded-xl"
                        />
                    )}

                </div>

                {canDelete && (
                    <button
                        type="button"
                        onClick={onDelete}
                        className="mt-1 px-2 text-xs text-gray-400 flex items-center gap-1"
                    >
                        <Trash2 className="size-3" />
                        {t('common:delete')}
                    </button>
                )}

            </div>

        </div>
    )
}