import { AccountMenu } from '@/components/organisms/AccountMenu'
import { Link, createFileRoute, useMatches } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import CircleUpLogo from '@/assets/images/circle-up.svg?react'
import type { Schema } from 'amplify/data/resource'
import { UserSearch } from '@/components/organisms/UserSearch'
import { CalendarDays } from 'lucide-react'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import { generateHTML } from '@tiptap/html'
import { tiptapExtensions } from '@/utils/tiptapConfig'
import { getUrl } from 'aws-amplify/storage'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useReportDialog } from '@/components/organisms/ReportDialog'

import { Button } from '@/components/atoms/Button'
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogTitle,
} from '@/components/atoms/Dialog'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { FeedPost } from '@/components/organisms/FeedPost'
import { StoryMoreDialog } from '@/components/organisms/StoryMoreDialog'
import { useGroups } from '@/hooks/useGroups'
import { useImages } from '@/hooks/useImages'
import { usePeople } from '@/hooks/usePeople'
import { useStories } from '@/hooks/useStories'


type Story = Schema['Story']['type']

type CountryFilter = 'all' | 'lv' | 'de' | 'no' | 'gb'

function normalizeCountry(country?: string | null): string {
    const normalized = country?.trim().toLowerCase() ?? ''
    return normalized === 'uk' ? 'gb' : normalized
}

type ConnectItem = {
    type: 'person' | 'group'
    data: any
}

type ChallengeGroupEvent = Schema['ChallengeGroupEvent']['type']
type ChallengeGroupEventAttendee =
    Schema['ChallengeGroupEventAttendee']['type']

type PublicEvent = ChallengeGroupEvent & {
    ownerCountry?: string | null
    attendees?: Array<ChallengeGroupEventAttendee>
}

const selectedLocationMarkerIcon = L.divIcon({
    className: 'public-event-selected-location-marker',
    html: `<div style="width:34px;height:34px;border-radius:9999px;background:#ef4444;border:4px solid white;box-shadow:0 3px 14px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;color:white;font-weight:800;">📍</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
})

export const Route = createFileRoute('/_authed/community')({
    component: App,
})

function ProfilePlaceholderIcon({
    size = 'md',
}: {
    size?: 'sm' | 'md' | 'lg'
}) {
    const iconSize =
        size === 'lg' ? 'size-12' : size === 'md' ? 'size-8' : 'size-5'

    return (
        <div className="w-full h-full rounded-full bg-[#F7F7F7] flex items-center justify-center">
            <svg
                viewBox="0 0 24 24"
                fill="none"
                className={`${iconSize} text-[#007C73]`}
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
        size === 'lg' ? 'size-12' : size === 'md' ? 'size-9' : 'size-6'

    return (
        <div className="w-full h-full rounded-full bg-[#F7F7F7] flex items-center justify-center">
            <svg
                viewBox="0 0 24 24"
                fill="none"
                className={`${iconSize} text-[#007C73]`}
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



function App() {

    const { t } = useTranslation(['common'])
    const matches = useMatches()
    const context = matches[0].context

    const [selectedCountry, setSelectedCountry] = useState<CountryFilter>('all')
    const [selectedStory, setSelectedStory] = useState<Story | null>(null)
    const [selectedConnectItem, setSelectedConnectItem] =
        useState<ConnectItem | null>(null)

    const [events, setEvents] = useState<Array<PublicEvent>>([])
    const [eventsLoading, setEventsLoading] = useState(true)
    const [eventsCalendarOpen, setEventsCalendarOpen] = useState(false)
    const [selectedEvent, setSelectedEvent] = useState<PublicEvent | null>(null)
    const [calendarSelectedDate, setCalendarSelectedDate] = useState(
        new Date().toISOString().slice(0, 10),
    )


    const [headerVisible, setHeaderVisible] = useState(true)
    const lastScrollY = useRef(0)



    const categoryFilter = undefined

    useEffect(() => {
        const loadEvents = async () => {
            setEventsLoading(true)

            try {
                const nowIso = new Date().toISOString()

                const loadedEvents = (await listAll(
                    amplifyClient.models.ChallengeGroupEvent.list,
                    {
                        filter: {
                            eventDateTime: { ge: nowIso },
                            visibility: { eq: 'PUBLIC' },
                        },
                    },
                )) as Array<ChallengeGroupEvent>

                const loadedAttendees = (await listAll(
                    amplifyClient.models.ChallengeGroupEventAttendee.list,
                    {},
                )) as Array<ChallengeGroupEventAttendee>

                // Resolve each unique owner once, with bounded concurrent requests.
                // A missing/unreadable profile keeps the event in the All countries view.
                const ownerCountries = new Map<string, string | null>()
                const ownerIds = [...new Set(loadedEvents.map((event) => event.ownerId))]

                for (let offset = 0; offset < ownerIds.length; offset += 10) {
                    await Promise.all(
                        ownerIds.slice(offset, offset + 10).map(async (ownerId) => {
                            try {
                                const { data: profile, errors } =
                                    await amplifyClient.models.UserProfile.get({ id: ownerId })

                                if (errors?.length) {
                                    console.warn('Failed to load event owner country:', ownerId, errors)
                                }

                                ownerCountries.set(ownerId, profile?.country ?? null)
                            } catch (error) {
                                console.warn('Failed to load event owner country:', ownerId, error)
                                ownerCountries.set(ownerId, null)
                            }
                        }),
                    )
                }

                setEvents(
                    loadedEvents
                        .map((event) => ({
                            ...event,
                            ownerCountry: ownerCountries.get(event.ownerId) ?? null,
                            attendees: loadedAttendees.filter(
                                (attendee) => attendee.eventId === event.id && attendee.attending,
                            ),
                        }))
                        .sort(
                            (a, b) =>
                                new Date(a.eventDateTime).getTime() -
                                new Date(b.eventDateTime).getTime(),
                        ),
                )
            } catch (error) {
                console.error('Failed to load public events:', error)
                setEvents([])
            } finally {
                setEventsLoading(false)
            }
        }

        loadEvents()
    }, [])

    const { data: loadedSuggestedStories = [], isLoading: suggestedLoading } =
        useStories({
            filter: {
                isFeatured: true,
                category: categoryFilter,
            },
        })

    const { data: stories = [], isLoading: storiesLoading } = useStories({
        filter: {
            category: categoryFilter,
            isFeatured: false,
        },
    })

    const { data: groups = [], isLoading: groupsLoading } = useGroups({
        filter: { country: context.userCountry },
    })

    const { data: people = [], isLoading: peopleLoading } = usePeople({
        country: context.userCountry,
        currentUserId: context.userId,
        interests: [],
        themes: [],
        limit: 16,
    })

    // Filter the results locally so switching country does not depend on the
    // useStories hook's query key. Both hooks above request all countries.
    const suggestedStories = selectedCountry === 'all'
        ? loadedSuggestedStories
        : loadedSuggestedStories.filter(
            (story) => normalizeCountry(story.country) === selectedCountry,
        )
    const visibleStories = selectedCountry === 'all'
        ? stories
        : stories.filter((story) => normalizeCountry(story.country) === selectedCountry)
    const visibleEvents = selectedCountry === 'all'
        ? events
        : events.filter((event) => normalizeCountry(event.ownerCountry) === selectedCountry)

    const firstStory = visibleStories[0]
    const remainingStories = visibleStories.slice(1)

    useEffect(() => {
        const scrollContainer = document.getElementById('scroll-container')

        if (!scrollContainer) return

        const handleScroll = () => {
            const currentScrollY = scrollContainer.scrollTop

            if (currentScrollY < 200) {
                setHeaderVisible(true)
            } else if (currentScrollY > lastScrollY.current) {
                setHeaderVisible(false)
            } else if (currentScrollY < lastScrollY.current) {
                setHeaderVisible(true)
            }

            lastScrollY.current = currentScrollY
        }

        scrollContainer.addEventListener('scroll', handleScroll, { passive: true })

        return () => {
            scrollContainer.removeEventListener('scroll', handleScroll)
        }
    }, [])

    return (
        <div className="flex flex-col items-center">
            <FeedHeader visible={headerVisible} />

            <StoryMoreDialog
                selectedStory={selectedStory}
                setSelectedStory={setSelectedStory}
            />





            <ConnectItemDialog
                item={selectedConnectItem}
                setItem={setSelectedConnectItem}
            />

            <div className="flex flex-col gap-8 mt-6 max-w-[460px] mb-8 w-full">
                <div className="flex flex-col gap-2 px-4">

                    <select
                        id="community-country-filter"
                        value={selectedCountry}
                        onChange={(event) => {
                            setSelectedCountry(event.target.value as CountryFilter)
                            setSelectedEvent(null)
                            setSelectedStory(null)
                        }}
                        className="w-full rounded-2xl border border-gray-300 bg-white px-4 py-3 text-sm text-black focus:outline-none focus:ring-2 focus:ring-[#007C73]"
                    >
                        <option value="all">{t('common:allCountries', { defaultValue: 'All countries' })}</option>
                        <option value="lv">{t('common:countryLatvia', { defaultValue: 'Latvia' })}</option>
                        <option value="de">{t('common:countryGermany', { defaultValue: 'Germany' })}</option>
                        <option value="no">{t('common:countryNorway', { defaultValue: 'Norway' })}</option>
                        <option value="gb">{t('common:countryUnitedKingdom', { defaultValue: 'United Kingdom' })}</option>
                    </select>
                    {!eventsLoading && selectedCountry !== 'all' && visibleEvents.length === 0 && (
                        <Text variant="small" className="text-gray-500">
                            {t('common:noEventsInCountry', { defaultValue: 'No upcoming events for this country.' })}
                        </Text>
                    )}
                </div>

                <UpcomingEventsCarousel
                    events={visibleEvents.slice(0, 8)}
                    eventsLoading={eventsLoading}
                    currentUserId={context.userId}
                    onViewMore={() => setEventsCalendarOpen(true)}
                    onSelectEvent={(event) => {
                        setSelectedEvent(event)
                    }}
                    onChanged={() => {
                        window.location.reload()
                    }}
                />

                <EventsCalendarDialog
                    open={eventsCalendarOpen}
                    onOpenChange={setEventsCalendarOpen}
                    events={visibleEvents}
                    currentUserId={context.userId}
                    selectedDate={calendarSelectedDate}
                    onSelectedDateChange={setCalendarSelectedDate}
                />

                <Dialog open={!!selectedEvent} onOpenChange={() => setSelectedEvent(null)}>
                    <DialogContent className="max-h-[85vh] overflow-y-auto">
                        <DialogTitle>{selectedEvent?.title}</DialogTitle>

                        {selectedEvent && (
                            <PublicEventCard
                                event={selectedEvent}
                                currentUserId={context.userId}
                                initiallyOpen={true}
                                fullWidth={true}
                                onChanged={() => {
                                    window.location.reload()
                                }}
                            />
                        )}
                    </DialogContent>
                </Dialog>
                {suggestedLoading ? (
                    <div className="flex justify-center">
                        <LoadingSpinner />
                    </div>
                ) : suggestedStories.length > 0 ? (
                    <SuggestedStoriesCarousel
                        stories={suggestedStories}
                        setSelectedStory={setSelectedStory}
                    />
                ) : null}

                <PeopleRow
                    people={people}
                    peopleLoading={peopleLoading}
                    onSelect={setSelectedConnectItem}
                />


                {storiesLoading ? (
                    <div className="flex justify-center">
                        <LoadingSpinner />
                    </div>
                ) : firstStory ? (
                    <FeedPost story={firstStory} setSelectedStory={setSelectedStory} />
                ) : (
                    <div className="flex justify-center">
                        <Text>{t('common:noPostsFound')}</Text>
                    </div>
                )}

                <GroupsRow
                    groups={groups}
                    groupsLoading={groupsLoading}
                    onSelect={setSelectedConnectItem}
                />

                {!storiesLoading &&
                    remainingStories.map((story) => (
                        <FeedPost
                            key={story.id}
                            story={story}
                            setSelectedStory={setSelectedStory}
                        />
                    ))}
            </div>
        </div>
    )
}

function UpcomingEventsCarousel({
    events,
    eventsLoading,
    currentUserId,
    onViewMore,
    onSelectEvent,
    onChanged,
}: {
    events: PublicEvent[]
    eventsLoading: boolean
    currentUserId: string
    onViewMore: () => void
    onSelectEvent: (event: PublicEvent) => void
    onChanged: () => void
}) {
    const { t } = useTranslation(['common', 'challenges'])

    if (eventsLoading) {
        return (
            <section className="flex justify-center px-4">
                <LoadingSpinner />
            </section>
        )
    }

    if (events.length === 0) return null

    return (
        <section className="flex flex-col gap-4 px-4 bg-transparent">
            <div className="flex items-center justify-between gap-3">
                <Text variant="ui-label" className="text-black!">
                    {t('challenges:upcomingEvents')}
                </Text>

                <button
                    type="button"
                    onClick={onViewMore}
                    className="text-primary text-sm font-medium"
                >
                    {t('common:more')}
                </button>
            </div>

            <div className="mx-[-16px] px-4">
                <div className="flex gap-4 overflow-x-auto scrollbar-hide">
                    {events.map((event) => (
                        <PublicEventCard
                            key={event.id}
                            event={event}
                            currentUserId={currentUserId}
                            onChanged={onChanged}
                            onClick={() => onSelectEvent(event)}
                            compact
                        />
                    ))}
                </div>
            </div>
        </section>
    )
}

export function PublicEventCard({
    event,
    currentUserId,
    onChanged,
    onClick,
    compact = false,
    initiallyOpen = false,
    fullWidth = false,
}: {
    event: PublicEvent
    currentUserId: string
    onChanged: () => void
    onClick?: () => void
    initiallyOpen?: boolean
    fullWidth?: boolean
    compact?: boolean
}) {
    const { t } = useTranslation(['common', 'challenges'])
    const [isOpen, setIsOpen] = useState(initiallyOpen)
    const { open } = useReportDialog()
    const attending = event.attendees?.some(
        (attendee) => attendee.userId === currentUserId,
    )

    const toggleAttendance = async () => {
        try {
            if (attending) {
                await amplifyClient.models.ChallengeGroupEventAttendee.update({
                    eventId: event.id,
                    userId: currentUserId,
                    attending: false,
                    respondedAt: new Date().toISOString(),
                })
            } else {
                await amplifyClient.models.ChallengeGroupEventAttendee.create({
                    eventId: event.id,
                    userId: currentUserId,
                    attending: true,
                    respondedAt: new Date().toISOString(),
                })
            }

            onChanged()
        } catch (error) {
            console.error('Failed to update event attendance:', error)
        }
    }

    return (
        <div
            className={`rounded-3xl border bg-white p-4 shadow-5 flex flex-col gap-3 ${fullWidth ? 'w-full' : 'shrink-0 w-[88%] max-w-[360px]'
                }`}
        >
            <button
                type="button"
                onClick={() => {
                    if (compact && onClick) {
                        onClick()
                        return
                    }

                    setIsOpen((prev) => !prev)
                }}
                className="text-left flex flex-col gap-3"
            >
                <div className="flex items-start gap-3">
                    <div className="rounded-2xl bg-gray-100 p-3">
                        <CalendarDays className="size-5" />
                    </div>

                    <div className="min-w-0">
                        <Text className="text-black! font-bold! line-clamp-2">
                            {event.title}
                        </Text>

                        <Text variant="small" className="text-gray-500">
                            {new Date(event.eventDateTime).toLocaleString()}
                        </Text>
                    </div>
                </div>

                <div className="flex flex-wrap gap-1">
                    {event.locationType === 'ONLINE' && (
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
                            {t('challenges:online')}
                        </span>
                    )}

                    {event.locationType === 'MAP_POINT' && (
                        <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs text-green-700">
                            {t('challenges:mapLocation')}
                        </span>
                    )}
                </div>
            </button>

            {!compact && isOpen && (
                <div className="flex flex-col gap-3 border-t pt-3">
                    {!compact && isOpen && (
                        <div className="flex flex-col gap-3 border-t pt-3">
                            {event.locationType === 'MAP_POINT' && event.lat && event.lon ? (
                                <LocationPreviewMap
                                    title={t('challenges:mapLocation')}
                                    eventTitle={event.title}
                                    eventDateTime={event.eventDateTime}
                                    eventDescription={event.description}
                                    lat={event.lat}
                                    lon={event.lon}
                                    initialZoom={15}
                                />
                            ) : (
                                event.description && (
                                    <EventDescription description={event.description} />
                                )
                            )}

                        </div>
                    )}

                    <div className="flex gap-2">
                        <Button
                            className="flex-1"
                            variant={attending ? 'primary' : 'secondary'}
                            onClick={toggleAttendance}
                        >
                            {attending
                                ? t('challenges:attending')
                                : t('challenges:iWillAttend')}
                        </Button>

                        {event.createdBy !== currentUserId && (
                            <Button
                                variant="tertriary"
                                onClick={() => open(event.id, 'event')}
                            >
                                {t('common:report')}
                            </Button>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}


export function LocationPreviewMap({
    title,
    eventTitle,
    eventDateTime,
    eventDescription,
    lat,
    lon,
    initialZoom = 15,
}: {
    title: string
    eventTitle?: string
    eventDateTime?: string
    eventDescription?: any
    lat?: number | null
    lon?: number | null
    initialZoom?: number
}) {
    const { t } = useTranslation(['common', 'challenges'])

    if (!lat || !lon) return null

    return (
        <div className="overflow-hidden rounded-2xl border bg-white">
            <div className="space-y-3 p-3 border-b">
                <Text variant="small" className="font-bold! text-black! uppercase tracking-wide">
                    {t('challenges:location')}:
                </Text>

                <Text className="font-bold! text-black!">{title}</Text>

                {eventTitle && (
                    <div className="border-t pt-3">
                        <Text variant="small" className="font-bold! !text-black block mb-1">
                            {t('challenges:events')}:
                        </Text>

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
                )}
            </div>

            <div className="h-[240px]">
                <MapContainer
                    center={[lat, lon]}
                    zoom={initialZoom}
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


export function EventDescription({ description }: { description?: any }) {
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

function EventsCalendarDialog({
    open,
    onOpenChange,
    events,
    currentUserId,
    selectedDate,
    onSelectedDateChange,
}: {
    open: boolean
    onOpenChange: (open: boolean) => void
    selectedDate: string
    onSelectedDateChange: (date: string) => void
    events: PublicEvent[]
    currentUserId: string
}) {
    const { t, i18n } = useTranslation(['common', 'challenges'])

    const today = new Date()


    const [visibleMonth, setVisibleMonth] = useState(
        new Date(today.getFullYear(), today.getMonth(), 1),
    )

    const monthStart = new Date(
        visibleMonth.getFullYear(),
        visibleMonth.getMonth(),
        1,
    )

    const monthEnd = new Date(
        visibleMonth.getFullYear(),
        visibleMonth.getMonth() + 1,
        0,
    )

    const calendarStart = new Date(monthStart)
    calendarStart.setDate(monthStart.getDate() - monthStart.getDay())

    const calendarEnd = new Date(monthEnd)
    calendarEnd.setDate(monthEnd.getDate() + (6 - monthEnd.getDay()))

    const days: string[] = []

    const cursor = new Date(calendarStart)

    while (cursor <= calendarEnd) {
        days.push(cursor.toISOString().slice(0, 10))
        cursor.setDate(cursor.getDate() + 1)
    }

    const eventsByDate = events.reduce<Record<string, PublicEvent[]>>(
        (acc, event) => {
            const key = new Date(event.eventDateTime).toISOString().slice(0, 10)
            acc[key] = acc[key] || []
            acc[key].push(event)
            return acc
        },
        {},
    )

    const selectedEvents = eventsByDate[selectedDate] || []

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[85vh] overflow-y-auto">
                <DialogTitle>{t('challenges:eventsCalendar')}</DialogTitle>

                <div className="flex items-center justify-between gap-3">
                    <Button
                        variant="secondary"
                        className="h-8 w-8 min-w-8 rounded-full p-0"
                        onClick={() =>
                            setVisibleMonth(
                                new Date(
                                    visibleMonth.getFullYear(),
                                    visibleMonth.getMonth() - 1,
                                    1,
                                ),
                            )
                        }
                    >
                        ‹
                    </Button>

                    <Text variant="h4" className="text-black!">
                        {visibleMonth.toLocaleDateString(i18n.language, {
                            month: 'long',
                            year: 'numeric',
                        })}
                    </Text>

                    <Button
                        variant="secondary"
                        className="h-8 w-8 min-w-8 rounded-full p-0"
                        onClick={() =>
                            setVisibleMonth(
                                new Date(
                                    visibleMonth.getFullYear(),
                                    visibleMonth.getMonth() + 1,
                                    1,
                                ),
                            )
                        }
                    >
                        ›
                    </Button>
                </div>

                <div className="grid grid-cols-7 gap-2">
                    {days.map((day) => {
                        const hasEvents = !!eventsByDate[day]?.length
                        const selected = selectedDate === day
                        const date = new Date(day)

                        const isCurrentMonth =
                            date.getMonth() === visibleMonth.getMonth() &&
                            date.getFullYear() === visibleMonth.getFullYear()

                        return (
                            <button
                                key={day}
                                type="button"
                                onClick={() => onSelectedDateChange(day)}
                                className={`rounded-2xl border p-2 text-center ${selected ? 'bg-primary text-white' : 'bg-white'
                                    } ${!isCurrentMonth ? 'opacity-40' : ''}`}
                            >
                                <div className="text-xs">
                                    {date.toLocaleDateString(i18n.language, { weekday: 'short' })}
                                </div>

                                <div className="font-bold">
                                    {date.getDate()}
                                </div>

                                {hasEvents && (
                                    <div
                                        className={`mx-auto mt-1 size-1.5 rounded-full ${selected ? 'bg-white' : 'bg-primary'
                                            }`}
                                    />
                                )}
                            </button>
                        )
                    })}
                </div>

                <div className="mt-5 flex flex-col gap-3">
                    {selectedEvents.length === 0 && (
                        <Text variant="small" className="text-gray-500">
                            {t('challenges:noEventsForDate')}
                        </Text>
                    )}

                    {selectedEvents.map((event) => (
                        <PublicEventCard
                            key={event.id}
                            event={event}
                            currentUserId={currentUserId}
                            initiallyOpen={false}
                            fullWidth={true}
                            onChanged={() => {
                                window.location.reload()
                            }}
                        />
                    ))}
                </div>
            </DialogContent>
        </Dialog>
    )
}

function SuggestedStoriesCarousel({
    stories,
    setSelectedStory,
}: {
    stories: Story[]
    setSelectedStory: (story: Story | null) => void
}) {
    const { t } = useTranslation(['common'])
    const scrollRef = useRef<HTMLDivElement | null>(null)
    const [activeIndex, setActiveIndex] = useState(0)
    const [isUserInteracting, setIsUserInteracting] = useState(false)
    const activeIndexRef = useRef(0)

    const scrollToIndex = (index: number) => {
        const container = scrollRef.current
        const child = container?.children[index] as HTMLElement | undefined

        if (!container || !child) return

        container.scrollTo({
            left: child.offsetLeft - container.offsetLeft,
            behavior: 'smooth',
        })
    }

    useEffect(() => {
        if (stories.length <= 1 || isUserInteracting) return

        const interval = window.setInterval(() => {
            const next = (activeIndexRef.current + 1) % stories.length
            activeIndexRef.current = next
            setActiveIndex(next)
            // Scrolling can synchronously dispatch events. Keep it outside the
            // React state updater, which React may call again in Strict Mode.
            scrollToIndex(next)
        }, 7500)

        return () => window.clearInterval(interval)
    }, [stories.length, isUserInteracting])

    const handleScroll = () => {
        const container = scrollRef.current
        if (!container) return

        const children = Array.from(container.children) as HTMLElement[]

        const closestIndex = children.reduce(
            (closest, child, index) => {
                const distance = Math.abs(child.offsetLeft - container.scrollLeft)

                return distance < closest.distance ? { index, distance } : closest
            },
            { index: 0, distance: Number.POSITIVE_INFINITY }
        ).index

        activeIndexRef.current = closestIndex
        setActiveIndex(closestIndex)
    }

    return (
        <section className="flex flex-col gap-4 px-4 bg-transparent">
            <div className="flex flex-col gap-1">
                <Text variant="ui-label" className="text-black!">
                    {t('common:suggested')}
                </Text>
            </div>

            <div
                ref={scrollRef}
                onScroll={handleScroll}
                onPointerDown={() => setIsUserInteracting(true)}
                onPointerUp={() => setIsUserInteracting(false)}
                onPointerCancel={() => setIsUserInteracting(false)}
                onMouseEnter={() => setIsUserInteracting(true)}
                onMouseLeave={() => setIsUserInteracting(false)}
                className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1 scrollbar-hide [background:transparent]"
            >
                {stories.map((story) => (
                    <div
                        key={story.id}
                        className="shrink-0 w-[92%] max-w-[430px] snap-center bg-transparent"
                    >
                        <div className="rounded-3xl bg-white">
                            <FeedPost story={story} setSelectedStory={setSelectedStory} />
                        </div>
                    </div>
                ))}
            </div>

            {stories.length > 1 && (
                <div className="flex justify-center gap-1.5">
                    {stories.map((story, index) => (
                        <button
                            key={story.id}
                            type="button"
                            onClick={() => {
                                activeIndexRef.current = index
                                setActiveIndex(index)
                                scrollToIndex(index)
                            }}
                            className={`h-1.5 rounded-full transition-all ${activeIndex === index ? 'w-5 bg-black' : 'w-1.5 bg-gray-300'
                                }`}
                            aria-label={`Go to news item ${index + 1}`}
                        />
                    ))}
                </div>
            )}
        </section>
    )
}

function PeopleRow({
    people,
    peopleLoading,
    onSelect,
}: {
    people: any[]
    peopleLoading: boolean
    onSelect: (item: ConnectItem) => void
}) {
    const { t } = useTranslation(['common', 'profile'])
    const matches = useMatches()
    const context = matches[0].context

    const [showSearch, setShowSearch] = useState(false)

    return (
        <section className="flex flex-col gap-4 px-4 bg-transparent">
            <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-3">
                    <Text variant="ui-label" className="text-black!">
                        {t('common:people')}
                    </Text>

                    <button
                        type="button"
                        onClick={() => setShowSearch((prev) => !prev)}
                        className="text-primary text-sm font-medium"
                    >
                        {showSearch ? t('common:close') : t('common:more')}
                    </button>
                </div>

                <Text variant="small" className="text-gray-500">
                    {t('common:peopleDescription')}
                </Text>
            </div>

            {showSearch && (
                <div className="rounded-2xl border bg-white p-3 shadow-5">
                    <UserSearch
                        excludeUserIds={[context.userId]}
                        actionLabel={t('common:viewProfile')}
                        selectedActionLabel={t('common:viewProfile')}
                        onSelect={(user) => {
                            onSelect({ type: 'person', data: user })
                        }}
                    />
                </div>
            )}

            {peopleLoading ? (
                <div className="flex justify-center">
                    <LoadingSpinner />
                </div>
            ) : people.length > 0 ? (
                <div className="mx-[-16px] px-4">
                    <div className="flex gap-4 overflow-x-auto scrollbar-hide">
                        {people.map((person) => (
                            <PersonBubble
                                key={person.id}
                                person={person}
                                onClick={() => onSelect({ type: 'person', data: person })}
                            />
                        ))}
                    </div>
                </div>
            ) : (
                <div className="rounded-2xl border bg-white p-5 text-center shadow-5">
                    <Text variant="small" className="text-gray-500">
                        {t('common:noPeopleFound')}
                    </Text>
                </div>
            )}
        </section>
    )
}

function GroupsRow({
    groups,
    groupsLoading,
    onSelect,
}: {
    groups: any[]
    groupsLoading: boolean
    onSelect: (item: ConnectItem) => void
}) {
    const { t } = useTranslation(['common'])

    return (
        <section className="flex flex-col gap-4 px-4 bg-transparent">
            <div className="flex flex-col gap-1">
                <Text variant="ui-label" className="text-black!">
                    {t('common:groups')}
                </Text>
                <Text variant="small" className="text-gray-500">
                    {t('common:groupsDescription')}
                </Text>
            </div>

            {groupsLoading ? (
                <div className="flex justify-center">
                    <LoadingSpinner />
                </div>
            ) : groups.length > 0 ? (
                <div className="mx-[-16px] px-4">
                    <div className="flex gap-5 overflow-x-auto scrollbar-hide">
                        {groups.map((group) => (
                            <GroupBubble
                                key={group.id}
                                group={group}
                                onClick={() => onSelect({ type: 'group', data: group })}
                            />
                        ))}
                    </div>
                </div>
            ) : (
                <div className="rounded-2xl border bg-white p-5 text-center shadow-5">
                    <Text variant="small" className="text-gray-500">
                        {t('common:noGroupsFound')}
                    </Text>
                </div>
            )}
        </section>
    )
}

function PersonBubble({
    person,
    onClick,
}: {
    person: any
    onClick: () => void
}) {
    const [imageBroken, setImageBroken] = useState(false)

    const displayName =
        person.name || person.displayName || person.username || 'User'

    const { data: profileImages } = useImages({
        params: {
            resourceType: 'userdata',
            resourceId: person.id,
            fileName: person.profilePictureName,
        },
        enabled: !!person.profilePictureName,
    })

    const profileImageUrl = profileImages?.[0]?.signedUrl
    const shouldShowImage = !!profileImageUrl && !imageBroken

    return (
        <button
            type="button"
            onClick={onClick}
            className="flex flex-col items-center gap-2 text-center shrink-0 appearance-none border-0 bg-transparent p-0"
        >
            <div className="size-16 rounded-full bg-gray-200 overflow-hidden flex items-center justify-center">
                {shouldShowImage ? (
                    <img
                        src={profileImageUrl}
                        alt={displayName}
                        className="size-full object-cover"
                        onError={() => setImageBroken(true)}
                    />
                ) : (
                    <ProfilePlaceholderIcon size="md" />
                )}
            </div>

            <Text variant="small" className="line-clamp-2 max-w-20">
                {displayName}
            </Text>
        </button>
    )
}

function GroupBubble({
    group,
    onClick,
}: {
    group: any
    onClick: () => void
}) {
    const [imageBroken, setImageBroken] = useState(false)

    const { data: iconImages } = useImages({
        params: {
            resourceType: 'group',
            resourceId: group.id,
            fileName: group.iconFileName,
        },
        enabled: !!group.iconFileName,
    })

    const iconUrl = iconImages?.[0]?.signedUrl
    const shouldShowImage = !!iconUrl && !imageBroken

    return (
        <button
            type="button"
            onClick={onClick}
            className="flex flex-col items-center gap-2 text-center shrink-0 bg-transparent border-none outline-none appearance-none p-0 m-0 shadow-none"
        >
            <div className="size-20 rounded-full bg-gray-200 overflow-hidden flex items-center justify-center">
                {shouldShowImage ? (
                    <img
                        src={iconUrl}
                        alt={group.name}
                        className="size-full object-cover"
                        onError={() => setImageBroken(true)}
                    />
                ) : (
                    <GroupPlaceholderIcon />
                )}
            </div>

            <Text variant="small" className="line-clamp-2 max-w-24">
                {group.name}
            </Text>
        </button>
    )
}

function ConnectDialogAvatar({
    item,
    displayName,
}: {
    item: ConnectItem
    displayName: string
}) {
    const [imageBroken, setImageBroken] = useState(false)

    const isGroup = item.type === 'group'
    const data = item.data

    const { data: images } = useImages({
        params: {
            resourceType: isGroup ? 'group' : 'userdata',
            resourceId: data.id,
            fileName: isGroup ? data.iconFileName || '' : data.profilePictureName || '',
        },
        enabled: isGroup ? !!data.iconFileName : !!data.profilePictureName,
    })

    const imageUrl = images?.[0]?.signedUrl
    const shouldShowImage = !!imageUrl && !imageBroken

    return (
        <div className="mx-auto size-24 rounded-full bg-gray-200 overflow-hidden flex items-center justify-center ring-1 ring-black/5">
            {shouldShowImage ? (
                <img
                    src={imageUrl}
                    alt={displayName}
                    className="size-full object-cover"
                    onError={() => setImageBroken(true)}
                />
            ) : isGroup ? (
                <GroupPlaceholderIcon />
            ) : (
                <ProfilePlaceholderIcon size="lg" />
            )}
        </div>
    )
}

function ConnectItemDialog({
    item,
    setItem,
}: {
    item: ConnectItem | null
    setItem: (item: ConnectItem | null) => void
}) {
    const { t } = useTranslation(['common'])

    if (!item) return null

    const isGroup = item.type === 'group'
    const data = item.data

    const displayName =
        data.name || data.displayName || data.username || t('common:user')

    const memberCount =
        data.members?.length ||
        data.groupMembers?.length ||
        data.users?.length ||
        data.memberCount ||
        0

    return (
        <Dialog open={!!item} onOpenChange={() => setItem(null)}>
            <DialogContent>
                <div className="flex flex-col items-center gap-3 text-center">
                    <ConnectDialogAvatar item={item} displayName={displayName} />

                    <DialogTitle>{displayName}</DialogTitle>
                </div>

                <div className="flex flex-col gap-4">
                    {isGroup ? (
                        <>
                            {data.description ? (
                                <Text variant="small" className="text-gray-600">
                                    {data.description}
                                </Text>
                            ) : (
                                <Text variant="small" className="text-gray-500">
                                    {t('common:noGroupDescription')}
                                </Text>
                            )}

                            <Text variant="small" className="text-gray-500">
                                {memberCount > 0
                                    ? t('common:groupMembersCount', { count: memberCount })
                                    : t('common:noGroupMembersYet')}
                            </Text>
                        </>
                    ) : (
                        <>
                            {data.bio ? (
                                <Text variant="small" className="text-gray-600">
                                    {data.bio}
                                </Text>
                            ) : (
                                <Text variant="small" className="text-gray-500">
                                    {t('common:noUserBio')}
                                </Text>
                            )}

                            {(data.interests?.length > 0 || data.themes?.length > 0) && (
                                <div className="flex flex-col gap-2">
                                    {data.interests?.length > 0 && (
                                        <div className="flex flex-wrap gap-2">
                                            {data.interests.map((interest: string) => (
                                                <span
                                                    key={interest}
                                                    className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600"
                                                >
                                                    {interest}
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    {data.themes?.length > 0 && (
                                        <div className="flex flex-wrap gap-2">
                                            {data.themes.map((theme: string) => (
                                                <span
                                                    key={theme}
                                                    className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600"
                                                >
                                                    {theme}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>

                <DialogFooter>
                    {isGroup ? (
                        <Link to="/profile/groups/$groupId" params={{ groupId: data.id }}>
                            <Button>{t('common:openGroup')}</Button>
                        </Link>
                    ) : (
                        <Link to="/profile/view/$id" params={{ id: data.id }}>
                            <Button>{t('common:viewProfile')}</Button>
                        </Link>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}

interface FeedHeaderProps {
    visible: boolean
}

function FeedHeader({ visible }: FeedHeaderProps) {
    const { t } = useTranslation('common')
    return (
        <div className={`sticky top-0 w-full z-20 transition-transform duration-300 ${visible ? 'translate-y-0' : '-translate-y-[120%]'}`}>
            <div className="border-b bg-white md:mt-[34px] md:rounded-t-[10px]">
                <div className="flex items-center justify-between px-4 py-4">
                    <CircleUpLogo className="h-8 w-auto md:hidden" />
                    <Text variant="h4" className="hidden text-black! md:block">{t('community')}</Text>
                    <AccountMenu />
                </div>
            </div>
        </div>
    )
}
