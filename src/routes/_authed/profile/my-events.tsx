import { Link, createFileRoute, useMatches } from '@tanstack/react-router'
import {
    CalendarDays,
    ChevronDown,
    MapPin,
    Users,
    Plus,
    Trash2,
    Pencil,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MapContainer, Marker, Popup, TileLayer, useMapEvents } from 'react-leaflet'
import type { LatLng } from 'leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocationPreviewMap } from '../index'

import type { Schema } from 'amplify/data/resource'

import { Button } from '@/components/atoms/Button'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { ClearBg } from '@/components/organisms/ClearBg'
import { Header } from '@/components/organisms/Header'
import { useImages } from '@/hooks/useImages'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import { toast } from 'sonner'
import type { JSONContent } from '@tiptap/react'
import { ArticleEditor } from '@/components/organisms/admin/ArticleEditor'
import { Input } from '@/components/atoms/Input'
import { useMapSettings, useStakeholders } from '@/hooks/useStakeholder'
import {
    Dialog,
    DialogContent,
    DialogTitle,
} from '@/components/atoms/Dialog'

export const Route = createFileRoute('/_authed/profile/my-events')({
    component: RouteComponent,
})

type ChallengeGroupEvent = Schema['ChallengeGroupEvent']['type']
type ChallengeGroupEventAttendee = Schema['ChallengeGroupEventAttendee']['type']
type UserProfile = Schema['UserProfile']['type']

type EventWithAttendees = ChallengeGroupEvent & {
    attendees: Array<ChallengeGroupEventAttendee & { profile?: UserProfile | null }>
}

type EventLocation = {
    type: 'MAP_POINT' | 'ONLINE'
    stakeholderId?: string | null
    lat?: number | null
    lon?: number | null
} | null

function toDateTimeLocal(value?: string | null) {
    if (!value) return ''

    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ''

    const pad = (number: number) => String(number).padStart(2, '0')

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
        date.getDate(),
    )}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function parseEventDescription(
    value: ChallengeGroupEvent['description'],
): JSONContent | null {
    if (!value) return null

    if (typeof value === 'string') {
        try {
            return JSON.parse(value) as JSONContent
        } catch {
            return null
        }
    }

    return value as JSONContent
}

function RouteComponent() {
    const { t } = useTranslation(['profile', 'common', 'challenges'])
    const matches = useMatches()
    const context = matches[0].context
    const ownerCountry = context.userCountry || 'lv'

    const { data: stakeholders } = useStakeholders({
        filter: { country: ownerCountry },
        enabled: !!ownerCountry,
    })

    const { data: mapSettings } = useMapSettings(ownerCountry)

    const publicMapPoints = useMemo(() => {
        return (stakeholders || [])
            .filter((st) => st.geoJson?.lat && st.geoJson.lon)
            .map((st) => ({
                id: st.id,
                name: st.name,
                description: st.description,
                lat: st.geoJson!.lat,
                lon: st.geoJson!.lon,
            }))
    }, [stakeholders])

    const initialCenter: [number, number] = mapSettings
        ? [mapSettings.startLat, mapSettings.startLon]
        : publicMapPoints.length > 0
            ? [publicMapPoints[0].lat, publicMapPoints[0].lon]
            : [56.9496, 24.1052]

    const initialZoom = mapSettings?.startZoom || 13

    const [createdEvents, setCreatedEvents] = useState<EventWithAttendees[]>([])
    const [attendingEvents, setAttendingEvents] = useState<EventWithAttendees[]>([])
    const [loading, setLoading] = useState(true)

    const [eventDialogOpen, setEventDialogOpen] = useState(false)
    const [editingEventId, setEditingEventId] = useState<string | null>(null)

    const [eventTitle, setEventTitle] = useState('')
    const [eventDateTime, setEventDateTime] = useState('')
    const [eventDescription, setEventDescription] = useState<JSONContent | null>(null)
    const [eventLocation, setEventLocation] = useState<EventLocation>(null)
    const [locationPickerOpen, setLocationPickerOpen] = useState(false)
    const [draftLocation, setDraftLocation] = useState<EventLocation>(null)

    const [eventVisibility, setEventVisibility] = useState<
        'PUBLIC' | 'COMMUNITY_GROUP'
    >('PUBLIC')

    const [selectedCommunityGroupId, setSelectedCommunityGroupId] = useState('')
    const [myCommunityGroups, setMyCommunityGroups] = useState<
        Array<Schema['Group']['type']>
    >([])

    const resetEventForm = () => {
        setEditingEventId(null)
        setEventTitle('')
        setEventDateTime('')
        setEventDescription(null)
        setEventVisibility('PUBLIC')
        setSelectedCommunityGroupId('')
        setEventLocation(null)
        setDraftLocation(null)
    }

    const openCreateDialog = () => {
        resetEventForm()
        setEventDialogOpen(true)
    }

    const closeEventDialog = () => {
        setEventDialogOpen(false)
        resetEventForm()
    }

    const openEditDialog = (event: EventWithAttendees) => {
        setEditingEventId(event.id)
        setEventTitle(event.title || '')
        setEventDateTime(toDateTimeLocal(event.eventDateTime))
        setEventDescription(parseEventDescription(event.description))
        setEventVisibility(
            event.visibility === 'COMMUNITY_GROUP' ? 'COMMUNITY_GROUP' : 'PUBLIC',
        )
        setSelectedCommunityGroupId(event.communityGroupId || '')

        if (event.locationType) {
            setEventLocation({
                type: event.locationType as 'MAP_POINT' | 'ONLINE',
                stakeholderId: event.stakeholderId || null,
                lat: event.lat ?? null,
                lon: event.lon ?? null,
            })
        } else {
            setEventLocation(null)
        }

        setDraftLocation(null)
        setEventDialogOpen(true)
    }

    const loadEvents = async () => {
        setLoading(true)

        try {
            const [allEventsRaw, allAttendancesRaw] = await Promise.all([
                listAll(amplifyClient.models.ChallengeGroupEvent.list, {}),
                listAll(amplifyClient.models.ChallengeGroupEventAttendee.list, {}),
            ])

            const allEvents = allEventsRaw as Array<ChallengeGroupEvent>
            const allAttendances = allAttendancesRaw as Array<ChallengeGroupEventAttendee>

            const attendingRows = allAttendances.filter(
                (row) => row.userId === context.userId && row.attending,
            )

            const attendingEventIds = new Set(attendingRows.map((row) => row.eventId))

            const myCreatedEvents = allEvents.filter(
                (event) => event.createdBy === context.userId,
            )

            const myAttendingEvents = allEvents.filter(
                (event) => attendingEventIds.has(event.id),
            )

            const relevantEventIds = new Set([
                ...myCreatedEvents.map((event) => event.id),
                ...myAttendingEvents.map((event) => event.id),
            ])

            const relevantAttendances = allAttendances.filter(
                (row) => relevantEventIds.has(row.eventId) && row.attending,
            )

            const uniqueUserIds = Array.from(
                new Set(relevantAttendances.map((row) => row.userId)),
            )

            const profiles = await Promise.all(
                uniqueUserIds.map(async (userId) => {
                    const { data } = await amplifyClient.models.UserProfile.get({ id: userId })
                    return data
                }),
            )

            const profileById = new Map(
                profiles.filter(Boolean).map((profile) => [profile!.id, profile]),
            )

            const attachAttendees = (event: ChallengeGroupEvent): EventWithAttendees => ({
                ...event,
                attendees: relevantAttendances
                    .filter((row) => row.eventId === event.id)
                    .map((row) => ({
                        ...row,
                        profile: profileById.get(row.userId) || null,
                    })),
            })

            const sortByDate = (events: EventWithAttendees[]) =>
                [...events].sort(
                    (a, b) =>
                        new Date(a.eventDateTime).getTime() -
                        new Date(b.eventDateTime).getTime(),
                )

            setCreatedEvents(sortByDate(myCreatedEvents.map(attachAttendees)))
            setAttendingEvents(sortByDate(myAttendingEvents.map(attachAttendees)))
        } catch (error) {
            console.error('Failed to load my events:', error)
            setCreatedEvents([])
            setAttendingEvents([])
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadEvents()
    }, [context.userId])

    useEffect(() => {
        const loadMyGroups = async () => {
            try {
                const groupMemberships = (await listAll(
                    amplifyClient.models.GroupMember.list,
                    {
                        filter: {
                            userId: { eq: context.userId },
                        },
                    },
                )) as Array<Schema['GroupMember']['type']>

                const loadedGroups = await Promise.all(
                    groupMemberships.map(async (membership) => {
                        const { data: group } = await amplifyClient.models.Group.get({
                            id: membership.groupId,
                        })

                        return group
                    }),
                )

                setMyCommunityGroups(
                    loadedGroups.filter(Boolean) as Array<Schema['Group']['type']>,
                )
            } catch (error) {
                console.error('Failed to load my groups:', error)
                setMyCommunityGroups([])
            }
        }

        loadMyGroups()
    }, [context.userId])

    const deleteEvent = async (eventId: string) => {
        try {
            await amplifyClient.models.ChallengeGroupEvent.delete({
                id: eventId,
            })

            await loadEvents()
            toast.success(t('common:deleted'))
        } catch (error) {
            console.error('Failed to delete event:', error)
            toast.error(t('challenges:failedDeleteEvent'))
        }
    }

    const saveEvent = async () => {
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
            const descriptionString = eventDescription
                ? JSON.stringify(eventDescription)
                : null

            const hasImages = descriptionString?.includes('content/') || false

            const payload: any = {
                title: eventTitle.trim(),
                eventDateTime: new Date(eventDateTime).toISOString(),
                visibility: eventVisibility,
                communityGroupId:
                    eventVisibility === 'COMMUNITY_GROUP' ? selectedCommunityGroupId : null,

                description: descriptionString,

                locationType: eventLocation?.type || null,
                stakeholderId: eventLocation?.stakeholderId || null,
                lat: eventLocation?.lat ?? null,
                lon: eventLocation?.lon ?? null,
            }

            if (hasImages) {
                payload.imageModerationStatus = 'PENDING'
            }

            let result: any

            if (editingEventId) {
                result = await amplifyClient.models.ChallengeGroupEvent.update({
                    id: editingEventId,
                    ...payload,
                })
            } else {
                result = await amplifyClient.models.ChallengeGroupEvent.create({
                    ...payload,
                    ownerId: context.userId,
                    challengeId: 'standalone',
                    createdBy: context.userId,
                    createdAt: new Date().toISOString(),
                })
            }

            if (result.errors?.length) {
                console.error('EVENT SAVE ERRORS', result.errors)
                toast.error(
                    editingEventId
                        ? t('challenges:failedUpdateEvent')
                        : t('challenges:failedCreateEvent'),
                )
                return
            }

            const savedEventId = result.data?.id || editingEventId

            if (hasImages && savedEventId) {
                try {
                    await amplifyClient.mutations.moderateImage({
                        resourceType: 'ChallengeGroupEvent',
                        resourceId: savedEventId,
                    })
                } catch (e) {
                    console.error('Moderation trigger failed:', e)
                }
            }

            closeEventDialog()
            await loadEvents()

            toast.success(editingEventId ? t('common:saved') : t('common:created'))
        } catch (error) {
            console.error('Failed to save event:', error)
            toast.error(
                editingEventId
                    ? t('challenges:failedUpdateEvent')
                    : t('challenges:failedCreateEvent'),
            )
        }
    }

    return (
        <div className="relative flex flex-col pb-8 md:pb-16">
            <ClearBg />

            <Header
                title={t('profile:myEvents')}
                arrowPositon="left"
                onArrowClick={() => window.history.back()}
                className="max-md:hidden"
            />

            <Header
                title={t('profile:myEvents')}
                arrowPositon="left"
                onArrowClick={() => window.history.back()}
                className="md:hidden"
            />

            <div className="flex flex-col gap-8 p-4 md:p-12 max-w-[720px] w-full mx-auto">
                <div className="flex justify-end">
                    <Button
                        variant="secondary"
                        className="rounded-full border-border w-fit text-black"
                        onClick={openCreateDialog}
                    >
                        <Plus className="size-4" />
                        {t('challenges:createEvent')}
                    </Button>
                </div>

                {loading ? (
                    <div className="flex justify-center py-10">
                        <LoadingSpinner />
                    </div>
                ) : (
                    <>
                        <EventSection
                            title={t('profile:eventsICreated')}
                            emptyText={t('profile:noCreatedEvents')}
                            events={createdEvents}
                            currentUserId={context.userId}
                            onDelete={deleteEvent}
                            onEdit={openEditDialog}
                        />

                        <EventSection
                            title={t('profile:eventsIWillAttend')}
                            emptyText={t('profile:noAttendingEvents')}
                            events={attendingEvents}
                            currentUserId={context.userId}
                            onDelete={deleteEvent}
                            onEdit={openEditDialog}
                        />
                    </>
                )}
            </div>

            <CreateEventDialog
                open={eventDialogOpen}
                onOpenChange={(nextOpen) => {
                    if (!nextOpen) {
                        closeEventDialog()
                    } else {
                        setEventDialogOpen(true)
                    }
                }}
                isEditing={!!editingEventId}
                eventTitle={eventTitle}
                setEventTitle={setEventTitle}
                eventDateTime={eventDateTime}
                setEventDateTime={setEventDateTime}
                eventDescription={eventDescription}
                setEventDescription={setEventDescription}
                eventVisibility={eventVisibility}
                setEventVisibility={setEventVisibility}
                selectedCommunityGroupId={selectedCommunityGroupId}
                setSelectedCommunityGroupId={setSelectedCommunityGroupId}
                myCommunityGroups={myCommunityGroups}
                currentUserId={context.userId}
                eventLocation={eventLocation}
                onPickLocation={() => {
                    setDraftLocation(eventLocation)
                    setLocationPickerOpen(true)
                }}
                onClearLocation={() => setEventLocation(null)}
                onSubmit={saveEvent}
                onCancel={closeEventDialog}
            />

            <LocationPickerModal
                open={locationPickerOpen}
                title={t('challenges:selectEventLocation')}
                initialCenter={initialCenter}
                initialZoom={initialZoom}
                publicMapPoints={publicMapPoints}
                draftLocation={draftLocation}
                onDraftLocationChange={setDraftLocation}
                onCancel={() => {
                    setLocationPickerOpen(false)
                    setDraftLocation(null)
                }}
                onConfirm={() => {
                    if (!draftLocation) return
                    setEventLocation(draftLocation)
                    setLocationPickerOpen(false)
                    setDraftLocation(null)
                }}
            />
        </div>
    )
}

function CreateEventDialog({
    open,
    onOpenChange,
    isEditing,
    eventTitle,
    setEventTitle,
    eventDateTime,
    setEventDateTime,
    eventDescription,
    eventLocation,
    onPickLocation,
    onClearLocation,
    setEventDescription,
    eventVisibility,
    setEventVisibility,
    selectedCommunityGroupId,
    setSelectedCommunityGroupId,
    myCommunityGroups,
    currentUserId,
    onSubmit,
    onCancel,
}: {
    open: boolean
    onOpenChange: (open: boolean) => void
    isEditing: boolean
    eventTitle: string
    setEventTitle: (value: string) => void
    eventLocation: EventLocation
    onPickLocation: () => void
    onClearLocation: () => void
    eventDateTime: string
    setEventDateTime: (value: string) => void
    eventDescription: JSONContent | null
    setEventDescription: (value: JSONContent | null) => void
    eventVisibility: 'PUBLIC' | 'COMMUNITY_GROUP'
    setEventVisibility: (value: 'PUBLIC' | 'COMMUNITY_GROUP') => void
    selectedCommunityGroupId: string
    setSelectedCommunityGroupId: (value: string) => void
    myCommunityGroups: Array<Schema['Group']['type']>
    currentUserId: string
    onSubmit: () => void
    onCancel: () => void
}) {
    const { t } = useTranslation(['common', 'challenges'])

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[85vh] overflow-y-auto">
                <DialogTitle>
                    {isEditing ? t('common:edit') : t('challenges:createEvent')}
                </DialogTitle>

                <div className="flex flex-col gap-3">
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
                        contentStorageKey={`profile-event-${currentUserId}`}
                    />

                    <div className="flex flex-col gap-2 rounded-2xl bg-white p-3 border">
                        <Text variant="small" className="font-medium! text-black!">
                            {t('challenges:eventVisibility')}
                        </Text>

                        <div className="flex flex-wrap gap-2">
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
                                variant={
                                    eventVisibility === 'COMMUNITY_GROUP'
                                        ? 'primary'
                                        : 'secondary'
                                }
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

                        <Button
                            variant={eventLocation ? 'primary' : 'secondary'}
                            onClick={onPickLocation}
                        >
                            <MapPin className="size-4" />
                            {eventLocation
                                ? t('challenges:locationAdded')
                                : t('challenges:addLocation')}
                        </Button>

                        {eventLocation && (
                            <Button variant="secondary" onClick={onClearLocation}>
                                {t('common:delete')}
                            </Button>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-2 justify-end">
                        <Button variant="secondary" onClick={onCancel}>
                            {t('common:cancel')}
                        </Button>

                        <Button onClick={onSubmit}>
                            {isEditing ? (
                                <Pencil className="size-4" />
                            ) : (
                                <Plus className="size-4" />
                            )}
                            {isEditing ? t('common:save') : t('challenges:createEvent')}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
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

    draftLocation: EventLocation
    onDraftLocationChange: (location: EventLocation) => void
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
                            draftLocation?.type === 'MAP_POINT' &&
                                draftLocation.lat &&
                                draftLocation.lon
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

                        {draftLocation?.type === 'MAP_POINT' &&
                            draftLocation.lat &&
                            draftLocation.lon && (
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
    className: 'profile-event-public-marker',
    html: `<div style="width:14px;height:14px;border-radius:9999px;background:#0f766e;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,.25);"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
})

const selectedLocationMarkerIcon = L.divIcon({
    className: 'profile-event-selected-location-marker',
    html: `<div style="width:34px;height:34px;border-radius:9999px;background:#ef4444;border:4px solid white;box-shadow:0 3px 14px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;color:white;font-weight:800;">📍</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
})

function EventSection({
    title,
    emptyText,
    events,
    currentUserId,
    onDelete,
    onEdit,
}: {
    title: string
    emptyText: string
    events: EventWithAttendees[]
    currentUserId: string
    onDelete: (eventId: string) => void
    onEdit: (event: EventWithAttendees) => void
}) {
    return (
        <section className="shadow-5 rounded-2xl p-5 md:p-7 flex flex-col gap-5 bg-white">
            <Text variant="h4" mobileVariant="h3" className="text-black!">
                {title}
            </Text>

            {events.length === 0 ? (
                <Text variant="small" className="text-gray-500">
                    {emptyText}
                </Text>
            ) : (
                <div className="flex flex-col gap-3">
                    {events.map((event) => (
                        <MyEventCard
                            key={event.id}
                            event={event}
                            currentUserId={currentUserId}
                            onDelete={onDelete}
                            onEdit={onEdit}
                        />
                    ))}
                </div>
            )}
        </section>
    )
}

function MyEventCard({
    event,
    currentUserId,
    onDelete,
    onEdit,
}: {
    event: EventWithAttendees
    currentUserId: string
    onDelete: (eventId: string) => void
    onEdit: (event: EventWithAttendees) => void
}) {
    const { t } = useTranslation(['common', 'challenges'])
    const [open, setOpen] = useState(false)
    const canManage = event.createdBy === currentUserId

    const otherAttendees = useMemo(
        () => event.attendees.filter((attendee) => attendee.userId !== currentUserId),
        [event.attendees, currentUserId],
    )

    const locationLabel =
        event.locationType === 'ONLINE'
            ? t('challenges:online')
            : event.locationType === 'MAP_POINT'
                ? t('challenges:mapLocation')
                : t('challenges:noLocation')

    return (
        <div className="rounded-2xl bg-gray-50 px-4 py-3">
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                className="w-full text-left flex items-start justify-between gap-3"
            >
                <div className="min-w-0 flex flex-col gap-1">
                    <Text className="text-black! font-bold!">
                        {event.title}
                    </Text>

                    <div className="flex items-center gap-1 text-gray-500">
                        <CalendarDays className="size-4 shrink-0" />
                        <Text variant="small" className="text-gray-500">
                            {new Date(event.eventDateTime).toLocaleString()}
                        </Text>
                    </div>

                    <div className="flex items-center gap-1 text-gray-500">
                        <MapPin className="size-4 shrink-0" />
                        <Text variant="small" className="text-gray-500">
                            {locationLabel}
                        </Text>
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                        <AvatarStack attendees={event.attendees} max={5} />

                        <Text variant="small" className="text-gray-500">
                            {t('challenges:participantsCount', {
                                count: event.attendees.length,
                            })}
                        </Text>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {canManage && (
                        <>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation()
                                    onEdit(event)
                                }}
                            >
                                <Pencil className="size-4 text-gray-400 hover:text-black" />
                            </button>

                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation()
                                    onDelete(event.id)
                                }}
                            >
                                <Trash2 className="size-4 text-gray-400 hover:text-red-500" />
                            </button>
                        </>
                    )}

                    <ChevronDown
                        className={`size-5 text-gray-400 transition-transform ${open ? 'rotate-180' : ''
                            }`}
                    />
                </div>
            </button>

            {open && (
                <div className="mt-4 border-t pt-4 flex flex-col gap-4">
                    {event.locationType === 'MAP_POINT' &&
                        event.lat &&
                        event.lon && (
                            <LocationPreviewMap
                                title={t('challenges:mapLocation')}
                                eventTitle={event.title}
                                eventDateTime={event.eventDateTime}
                                eventDescription={event.description}
                                lat={event.lat}
                                lon={event.lon}
                                initialZoom={15}
                            />
                        )}

                    <div className="flex items-center gap-2">
                        <Users className="size-5 text-gray-500" />
                        <Text variant="ui-label" className="text-black!">
                            {t('challenges:participantProgress')}
                        </Text>
                    </div>

                    {event.attendees.length === 0 ? (
                        <Text variant="small" className="text-gray-500">
                            {t('profile:noEventAttendees')}
                        </Text>
                    ) : (
                        <div className="flex flex-col gap-2">
                            {event.attendees.map((attendee) => (
                                <AttendeeRow key={attendee.userId} attendee={attendee} />
                            ))}
                        </div>
                    )}

                    {otherAttendees.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                            {otherAttendees.map((attendee) => (
                                <ClickableAvatar
                                    key={attendee.userId}
                                    userId={attendee.userId}
                                    profile={attendee.profile}
                                    size="md"
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

function AttendeeRow({
    attendee,
}: {
    attendee: ChallengeGroupEventAttendee & { profile?: UserProfile | null }
}) {
    const displayName = attendee.profile?.name || 'User'

    return (
        <Link
            to="/profile/view/$id"
            params={{ id: attendee.userId }}
            className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 border"
        >
            <ClickableAvatar
                userId={attendee.userId}
                profile={attendee.profile}
                size="sm"
                noWrapperLink
            />

            <div className="min-w-0">
                <Text variant="small" className="text-black! font-medium!">
                    {displayName}
                </Text>

                {attendee.respondedAt && (
                    <Text variant="small" className="text-gray-500">
                        {new Date(attendee.respondedAt).toLocaleString()}
                    </Text>
                )}
            </div>
        </Link>
    )
}

function AvatarStack({
    attendees,
    max = 5,
}: {
    attendees: Array<ChallengeGroupEventAttendee & { profile?: UserProfile | null }>
    max?: number
}) {
    const visible = attendees.slice(0, max)
    const hiddenCount = attendees.length - visible.length

    return (
        <div className="flex -space-x-2">
            {visible.map((attendee) => (
                <ClickableAvatar
                    key={attendee.userId}
                    userId={attendee.userId}
                    profile={attendee.profile}
                    size="sm"
                />
            ))}

            {hiddenCount > 0 && (
                <div className="size-8 rounded-full bg-gray-200 border-2 border-white flex items-center justify-center">
                    <Text variant="small" className="text-gray-600 text-xs">
                        +{hiddenCount}
                    </Text>
                </div>
            )}
        </div>
    )
}

function ClickableAvatar({
    userId,
    profile,
    size = 'sm',
    noWrapperLink = false,
}: {
    userId: string
    profile?: UserProfile | null
    size?: 'sm' | 'md'
    noWrapperLink?: boolean
}) {
    const displayName = profile?.name || 'User'
    const sizeClass = size === 'md' ? 'size-10' : 'size-8'

    const { data: images } = useImages({
        params: {
            resourceType: 'userdata',
            resourceId: userId,
            fileName: profile?.profilePictureName || '',
        },
        enabled: !!profile?.profilePictureName,
    })

    const imageUrl = images?.[0]?.signedUrl

    const avatar = (
        <div
            className={`${sizeClass} rounded-full bg-gray-200 overflow-hidden border-2 border-white flex items-center justify-center shrink-0`}
            title={displayName}
        >
            {imageUrl ? (
                <img
                    src={imageUrl}
                    alt={displayName}
                    className="size-full object-cover"
                />
            ) : (
                <Text variant="small" className="text-gray-500">
                    {displayName.charAt(0).toUpperCase()}
                </Text>
            )}
        </div>
    )

    if (noWrapperLink) return avatar

    return (
        <Link to="/profile/view/$id" params={{ id: userId }}>
            {avatar}
        </Link>
    )
}