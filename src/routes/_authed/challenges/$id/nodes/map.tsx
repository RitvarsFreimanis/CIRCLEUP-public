import { createFileRoute, useMatches } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'
import type { ChallengeLoaderData } from '@/types/challengeRouteData'
import { generateHTML } from '@tiptap/html'
import { getUrl } from 'aws-amplify/storage'

import type { ChallengeCategory } from '@/types/challenge'

import { ChallengeContinueButton as Button } from '@/components/organisms/ChallengeFlowContext'
import { amplifyClient } from '@/utils/amplifyClient'
import { Text } from '@/components/atoms/Text'
import { Header } from '@/components/organisms/Header'
import { StageContent } from '@/components/organisms/StageContent'
import { useMapSettings, useStakeholders } from '@/hooks/useStakeholder'
import { useSecureChallengeProgression } from '@/hooks/useChallengeProgress'
import { customMarkerIcon } from '@/utils/leafletMarker'
import { tiptapExtensions } from '@/utils/tiptapConfig'

export const Route = createFileRoute('/_authed/challenges/$id/nodes/map')({
  component: RouteComponent,
})

type MaterialStream = 'Food' | 'Electronics' | 'Textile' | 'Packaging'

type ActivityType =
  | 'RecycleRight'
  | 'FixItAndCare'
  | 'UseItAgain'
  | 'ShareBorrowSwap'
  | 'ShopSmart'
  | 'EatSmart'
  | 'CreateAndUpcycle'
  | 'LearnAndJoinIn'
  | 'ForKidsAndFamilies'

type PositionItem = {
  id: string
  lat: number
  lng: number
  name: string
  descriptionHtml: string
  materialStreams: MaterialStream[]
  activityTypes: ActivityType[]
}

const ACTIVITY_TYPE_VALUES: ActivityType[] = [
  'RecycleRight',
  'FixItAndCare',
  'UseItAgain',
  'ShareBorrowSwap',
  'ShopSmart',
  'EatSmart',
  'CreateAndUpcycle',
  'LearnAndJoinIn',
  'ForKidsAndFamilies',
]

function toggleArrayValue<T>(array: T[], value: T): T[] {
  return array.includes(value)
    ? array.filter((item) => item !== value)
    : [...array, value]
}

function matchesMultiSelect(selected: string[], values: string[]) {
  if (selected.length === 0) return true
  return selected.some((item) => values.includes(item))
}

function formatActivityLabel(
  activity: ActivityType,
  t: (key: string, options?: any) => string,
) {
  return t(`activityTypes.${activity}`, { ns: 'resources' })
}

function getMarkerColor(
  materialStreams: MaterialStream[],
  activityTypes: ActivityType[],
) {
  if (activityTypes.includes('FixItAndCare')) return '#3b82f6'
  if (activityTypes.includes('UseItAgain')) return '#22c55e'
  if (activityTypes.includes('ShareBorrowSwap')) return '#8b5cf6'
  if (activityTypes.includes('EatSmart')) return '#84cc16'
  if (materialStreams.includes('Electronics')) return '#6366f1'
  if (materialStreams.includes('Textile')) return '#ec4899'
  if (materialStreams.includes('Packaging')) return '#f59e0b'
  if (materialStreams.includes('Food')) return '#10b981'
  return '#0f766e'
}

function getMarkerIcon(
  materialStreams: MaterialStream[],
  activityTypes: ActivityType[],
  isSelected = false,
) {
  const color = getMarkerColor(materialStreams, activityTypes)
  const size = isSelected ? 24 : 18
  const innerSize = isSelected ? 14 : 18
  const anchor = size / 2

  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div style="
        width: ${size}px;
        height: ${size}px;
        border-radius: 9999px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: ${isSelected ? 'rgba(255,255,255,0.95)' : 'transparent'};
        box-shadow: ${isSelected ? '0 0 0 4px rgba(15,118,110,0.18)' : 'none'};
      ">
        <div style="
          width: ${innerSize}px;
          height: ${innerSize}px;
          border-radius: 9999px;
          background: ${color};
          border: 3px solid white;
          box-shadow: 0 2px 8px rgba(0,0,0,0.25);
        "></div>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [anchor, anchor],
    popupAnchor: [0, -10],
  })
}

function renderDescriptionHtml(description: unknown): string {
  if (!description) return ''

  try {
    const parsed =
      typeof description === 'string' ? JSON.parse(description) : description

    if (parsed && typeof parsed === 'object') {
      return generateHTML(parsed as any, tiptapExtensions)
    }

    return typeof description === 'string' ? description : ''
  } catch {
    return typeof description === 'string' ? description : ''
  }
}

function looksLikeStoragePath(value: string | null) {
  if (!value) return false
  return (
    value.startsWith('content/') ||
    value.startsWith('public/') ||
    value.startsWith('protected/') ||
    value.startsWith('private/')
  )
}

async function resolveImageUrlsFromHtml(html: string): Promise<string> {
  if (!html) return ''

  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')
  const images = Array.from(doc.querySelectorAll('img'))

  if (images.length === 0) return html

  await Promise.all(
    images.map(async (img) => {
      const src = img.getAttribute('src')
      const title = img.getAttribute('title')
      const dataPath = img.getAttribute('data-path')

      let storagePath: string | null = null

      if (looksLikeStoragePath(src)) {
        storagePath = src
      } else if (looksLikeStoragePath(title)) {
        storagePath = title
      } else if (looksLikeStoragePath(dataPath)) {
        storagePath = dataPath
      }

      if (!storagePath) return

      try {
        const { url } = await getUrl({ path: storagePath })
        img.setAttribute('src', url.toString())
      } catch (error) {
        console.error(
          'Failed to resolve stakeholder image URL:',
          storagePath,
          error,
        )
      }
    }),
  )

  return doc.body.innerHTML
}

function hasMeaningfulDescription(html: string) {
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length > 0
}

function MapUpdater({
  center,
  zoom,
}: {
  center: [number, number] | null
  zoom?: number
}) {
  const map = useMap()

  useEffect(() => {
    if (!center) return

    map.setView(center, zoom ?? map.getZoom(), {
      animate: true,
    })
  }, [map, center, zoom])

  return null
}

function RouteComponent() {
  const { id } = Route.useParams()
  const data = useChallengeRouteData()
  return <ChallengeMap key={id} id={id} loaderData={data} />
}

function ChallengeMap({ id, loaderData }: { id: string; loaderData: ChallengeLoaderData }) {
  const { t } = useTranslation(['resources', 'challenges'])
  const matches = useMatches()
  const userCountry = matches[0]?.context.userCountry || loaderData.country || 'lv'
  const { currentNode, canGoBack } = loaderData

  const [category, setCategory] = useState<ChallengeCategory | null>(null)
  const [allPositions, setAllPositions] = useState<PositionItem[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [mapCenter, setMapCenter] = useState<[number, number] | null>(null)
  const [selectedActivityTypes, setSelectedActivityTypes] = useState<
    ActivityType[]
  >([])

  const { data: stakeholders } = useStakeholders({
    filter: { country: userCountry },
    enabled: !!category,
  })

  const { data: mapSettings } = useMapSettings(userCountry)

  const { progressChallengeAsync, isLoading } = useSecureChallengeProgression({
    challengeId: id,
  })

  useEffect(() => {
    let cancelled = false
    async function loadChallenge() {
      try {
        const result = await amplifyClient.models.Challenge.get({ id })
        if (result.errors?.length) throw new Error(result.errors[0].message)
        if (!result.data) throw new Error('Challenge not found')
        if (!cancelled) setCategory(result.data.category ?? null)
      } catch (error) {
        if (!cancelled) {
          console.error('Could not load challenge map category:', error)
          toast.error(t('common:error'))
        }
      }
    }
    void loadChallenge()
    return () => { cancelled = true }
  }, [id, t])

  useEffect(() => {
    let cancelled = false

    async function buildPositions() {
      if (!stakeholders) {
        if (!cancelled) setAllPositions([])
        return
      }

      const mapped = await Promise.all(
        stakeholders
          .filter((st) => {
            if (!st.geoJson?.lat || !st.geoJson.lon) return false

            return Array.isArray(st.materialStreams)
              ? st.materialStreams.includes(category as MaterialStream)
              : false
          })
          .map(async (st) => {
            const rawHtml = renderDescriptionHtml(st.description)
            const resolvedHtml = await resolveImageUrlsFromHtml(rawHtml)

            return {
              id: st.id,
              lat: st.geoJson!.lat,
              lng: st.geoJson!.lon,
              name: st.name,
              descriptionHtml: resolvedHtml,
              materialStreams: Array.isArray(st.materialStreams)
                ? (st.materialStreams as MaterialStream[])
                : [],
              activityTypes: Array.isArray(st.activityTypes)
                ? (st.activityTypes as ActivityType[])
                : [],
            } satisfies PositionItem
          }),
      )

      if (!cancelled) {
        setAllPositions(mapped)
      }
    }

    buildPositions()

    return () => {
      cancelled = true
    }
  }, [stakeholders, category])

  const positions = useMemo(() => {
    return allPositions.filter((st) => {
      return matchesMultiSelect(selectedActivityTypes, st.activityTypes)
    })
  }, [allPositions, selectedActivityTypes])

  const selectedStakeholder = positions.find((p) => p.id === selectedId)

  useEffect(() => {
    if (selectedId && !positions.some((pos) => pos.id === selectedId)) {
      setSelectedId(null)
    }
  }, [positions, selectedId])

  const initialCenter: [number, number] = mapSettings
    ? [mapSettings.startLat, mapSettings.startLon]
    : positions.length > 0
      ? [positions[0].lat, positions[0].lng]
      : [56.9496, 24.1052]

  const initialZoom = mapSettings?.startZoom || 13

  useEffect(() => {
    if (!selectedId) {
      setMapCenter(initialCenter)
    }
  }, [userCountry, initialCenter[0], initialCenter[1], initialZoom, selectedId])

  const handleSelectLocation = (placeId: string, lat: number, lng: number) => {
    setSelectedId(placeId)
    setMapCenter([lat, lng])
  }

  const handleContinue = async () => {
    try {
      await progressChallengeAsync({
        actionType: 'CONTINUE',
        actionData: undefined,
      })
    } catch {
      toast.error(t('failedContinue', { ns: 'challenges' }))
    }
  }

  const handleBack = async () => {
    if (currentNode.previousNodeId) {
      await progressChallengeAsync({
        actionType: 'GO_BACK',
        actionData: undefined,
      })
    }
  }

  const clearFilters = () => {
    setSelectedActivityTypes([])
  }

  const mapIntroKey = useMemo(() => {
    switch (category) {
      case 'Electronics':
        return 'findPlacesNearbyElectronics'
      case 'Textile':
        return 'findPlacesNearbyTextile'
      case 'Food':
        return 'findPlacesNearbyFood'
      case 'Packaging':
        return 'findPlacesNearbyPackaging'
      default:
        return 'findPlacesNearby'
    }
  }, [category])

  return (
    <StageContent className="relative w-full pb-6!">
      <Header
        title={t('map', { ns: 'resources' })}
        className="border-0 min-h-0! py-4"
        arrowPositon={canGoBack ? 'left' : undefined}
        onArrowClick={handleBack}
      />
      <div className="w-full space-y-5 px-4 pb-6 md:px-8">
        <section className="rounded-2xl border bg-white p-4 shadow-sm md:p-5">
          <div className="mb-4 text-sm text-gray-700 [&_p]:mb-3 [&_p:last-child]:mb-0"
            dangerouslySetInnerHTML={{ __html: t(mapIntroKey, { ns: 'resources' }) }} />
          <div className="relative isolate h-[300px] w-full overflow-hidden rounded-2xl bg-gray-100 md:h-[360px]">
            <MapContainer center={initialCenter} zoom={initialZoom} scrollWheelZoom={false}
              style={{ height: '100%', width: '100%' }} className="z-0">
              <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {positions.map(pos => (
                <Marker key={pos.id} position={[pos.lat, pos.lng]}
                  icon={pos.materialStreams.length > 0 || pos.activityTypes.length > 0
                    ? getMarkerIcon(pos.materialStreams, pos.activityTypes, selectedId === pos.id) : customMarkerIcon}
                  eventHandlers={{ click: () => handleSelectLocation(pos.id, pos.lat, pos.lng) }}>
                  <Popup><Text className="font-semibold">{pos.name}</Text></Popup>
                </Marker>
              ))}
              <MapUpdater center={mapCenter} zoom={initialZoom} />
            </MapContainer>
          </div>
        </section>

        <section className="rounded-2xl border bg-white p-4 shadow-sm md:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <Text variant="h4" className="text-black!">{t('filters', { ns: 'resources' })}</Text>
            <button type="button" onClick={clearFilters} className="rounded-full border px-3 py-1.5 text-sm text-primary">
              {t('clear', { ns: 'resources' })}
            </button>
          </div>
          <Text className="mb-3 text-sm font-medium">{t('typeOfActionsOffers', { ns: 'resources' })}</Text>
          <div className="flex flex-wrap gap-2">
            {ACTIVITY_TYPE_VALUES.map(activity => {
              const active = selectedActivityTypes.includes(activity)
              return <button key={activity} type="button" aria-pressed={active}
                onClick={() => setSelectedActivityTypes(previous => toggleArrayValue(previous, activity))}
                className={`rounded-full border px-3 py-2 text-xs transition-colors ${active ? 'border-primary bg-primary text-white' : 'border-gray-200 bg-white text-gray-700'}`}>
                {formatActivityLabel(activity, t)}
              </button>
            })}
          </div>
        </section>

        <section className="rounded-2xl border bg-white p-4 shadow-sm md:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <Text variant="h4" className="text-black!">{t('pointsOfInterest', { ns: 'resources' })}</Text>
            <span className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-600">{positions.length}</span>
          </div>
          <div className="divide-y divide-gray-100">
            {positions.map(pos => <button key={pos.id} type="button" aria-pressed={selectedId === pos.id}
              onClick={() => handleSelectLocation(pos.id, pos.lat, pos.lng)}
              className={`flex w-full items-start gap-3 rounded-xl px-3 py-4 text-left ${selectedId === pos.id ? 'bg-primary/5 ring-1 ring-primary/20' : 'hover:bg-gray-50'}`}>
              <span className="mt-1 size-3 shrink-0 rounded-full" style={{ backgroundColor: getMarkerColor(pos.materialStreams, pos.activityTypes) }} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-black">{pos.name}</span>
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {pos.materialStreams.map(stream => <span key={stream} className="rounded bg-primary/10 px-2 py-0.5 text-xs text-primary">{stream}</span>)}
                  {pos.activityTypes.map(activity => <span key={activity} className="rounded bg-green-50 px-2 py-0.5 text-xs text-green-800">{formatActivityLabel(activity, t)}</span>)}
                </span>
              </span>
            </button>)}
            {positions.length === 0 && <Text variant="secondary-small" className="py-4">{t('noDataFound', { ns: 'common' })}</Text>}
          </div>
        </section>

        {selectedStakeholder && hasMeaningfulDescription(selectedStakeholder.descriptionHtml) && (
          <section className="rounded-2xl border bg-white p-4 shadow-sm md:p-5">
            <Text variant="h4" className="mb-3 text-black!">{selectedStakeholder.name}</Text>
            <div className="text-sm text-gray-700 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg"
              dangerouslySetInnerHTML={{ __html: selectedStakeholder.descriptionHtml }} />
          </section>
        )}

        <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 pt-2">
          <Text variant="secondary-small" className="text-center">{t('mapGuidanceText', { ns: 'resources' })}</Text>
          <Button onClick={handleContinue} disabled={isLoading}>{t('continue', { ns: 'challenges' })}</Button>
        </div>
      </div>
    </StageContent>
  )
}
