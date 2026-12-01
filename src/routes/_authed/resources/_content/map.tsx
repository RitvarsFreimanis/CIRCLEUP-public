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
import { generateHTML } from '@tiptap/html'
import { getUrl } from 'aws-amplify/storage'

import { useTranslation } from 'react-i18next'
import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { StageContent } from '@/components/organisms/StageContent'
import { BottomSheet } from '@/components/atoms/BottomSheet'
import { useMapSettings, useStakeholders } from '@/hooks/useStakeholder'
import { customMarkerIcon } from '@/utils/leafletMarker'
import { tiptapExtensions } from '@/utils/tiptapConfig'

export const Route = createFileRoute('/_authed/resources/_content/map')({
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

const MATERIAL_STREAM_OPTIONS: { value: MaterialStream; labelKey: string }[] = [
  { value: 'Food', labelKey: 'materialStreams.Food' },
  { value: 'Electronics', labelKey: 'materialStreams.Electronics' },
  { value: 'Textile', labelKey: 'materialStreams.Textile' },
  { value: 'Packaging', labelKey: 'materialStreams.Packaging' },
]

const ACTIVITY_TYPE_OPTIONS: { value: ActivityType; labelKey: string }[] = [
  { value: 'RecycleRight', labelKey: 'activityTypes.RecycleRight' },
  { value: 'FixItAndCare', labelKey: 'activityTypes.FixItAndCare' },
  { value: 'UseItAgain', labelKey: 'activityTypes.UseItAgain' },
  { value: 'ShareBorrowSwap', labelKey: 'activityTypes.ShareBorrowSwap' },
  { value: 'ShopSmart', labelKey: 'activityTypes.ShopSmart' },
  { value: 'EatSmart', labelKey: 'activityTypes.EatSmart' },
  { value: 'CreateAndUpcycle', labelKey: 'activityTypes.CreateAndUpcycle' },
  { value: 'LearnAndJoinIn', labelKey: 'activityTypes.LearnAndJoinIn' },
  { value: 'ForKidsAndFamilies', labelKey: 'activityTypes.ForKidsAndFamilies' },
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
  const option = ACTIVITY_TYPE_OPTIONS.find((item) => item.value === activity)
  return option ? t(option.labelKey, { ns: 'resources' }) : activity
}

function formatMaterialStreamLabel(
  stream: MaterialStream,
  t: (key: string, options?: any) => string,
) {
  const option = MATERIAL_STREAM_OPTIONS.find((item) => item.value === stream)
  return option ? t(option.labelKey, { ns: 'resources' }) : stream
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
  const { t } = useTranslation(['resources', 'households'])
  const matches = useMatches()
  const context = matches[0].context
  const userCountry = context.userCountry || 'lv'

  const { data: stakeholders } = useStakeholders({
    filter: { country: userCountry },
  })
  const { data: mapSettings } = useMapSettings(userCountry)

  const [allPositions, setAllPositions] = useState<PositionItem[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [mapCenter, setMapCenter] = useState<[number, number] | null>(null)
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false)
  const [showFilters, setShowFilters] = useState(true)
  const [selectedMaterialStreams, setSelectedMaterialStreams] = useState<
    MaterialStream[]
  >([])
  const [selectedActivityTypes, setSelectedActivityTypes] = useState<
    ActivityType[]
  >([])
  const [isDesktopDescriptionExpanded, setIsDesktopDescriptionExpanded] =
    useState(false)
  const [isMobileDescriptionExpanded, setIsMobileDescriptionExpanded] =
    useState(false)

  useEffect(() => {
    let cancelled = false

    async function buildPositions() {
      if (!stakeholders) {
        if (!cancelled) setAllPositions([])
        return
      }

      const mapped = await Promise.all(
        stakeholders
          .filter((st) => st.geoJson?.lat && st.geoJson.lon)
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
  }, [stakeholders])

  const positions = useMemo(() => {
    return allPositions.filter((st) => {
      const materialMatch = matchesMultiSelect(
        selectedMaterialStreams,
        st.materialStreams,
      )
      const activityMatch = matchesMultiSelect(
        selectedActivityTypes,
        st.activityTypes,
      )

      return materialMatch && activityMatch
    })
  }, [allPositions, selectedMaterialStreams, selectedActivityTypes])

  const selectedStakeholder = positions.find((p) => p.id === selectedId)

  useEffect(() => {
    if (selectedId && !positions.some((pos) => pos.id === selectedId)) {
      setSelectedId(null)
    }
  }, [positions, selectedId])

  useEffect(() => {
    setIsDesktopDescriptionExpanded(false)
    setIsMobileDescriptionExpanded(false)
  }, [selectedId])

  const initialCenter: [number, number] = mapSettings
    ? [mapSettings.startLat, mapSettings.startLon]
    : positions.length > 0
      ? [positions[0].lat, positions[0].lng]
      : [56.9496, 24.1052]

  const initialZoom = mapSettings?.startZoom || 13

  useEffect(() => {
    setMapCenter(initialCenter)
  }, [userCountry, initialCenter[0], initialCenter[1], initialZoom])

  const handleSelectLocation = (id: string, lat: number, lng: number) => {
    setSelectedId(id)
    setMapCenter([lat, lng])
  }

  const handleLearnMore = (pos: PositionItem) => {
    setSelectedId(pos.id)
    setMapCenter([pos.lat, pos.lng])
    setIsBottomSheetOpen(true)
    setIsMobileDescriptionExpanded(true)
  }

  const handleDirections = () => {
    if (selectedStakeholder) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${selectedStakeholder.lat},${selectedStakeholder.lng}`
      window.open(url, '_blank')
    }
  }

  const clearFilters = () => {
    setSelectedMaterialStreams([])
    setSelectedActivityTypes([])
  }

  const selectedHasDescription = selectedStakeholder
    ? hasMeaningfulDescription(selectedStakeholder.descriptionHtml)
    : false

  return (
    <StageContent className="relative min-h-[calc(100vh-76px)] md:h-[calc(100vh-76px)] md:pt-26 pb-0!">
      <div
        className="relative h-[calc(100vh-76px)] md:h-full w-full overflow-hidden bg-white"
        style={{ isolation: 'isolate' }}
      >
        <div className="relative h-full w-full md:w-[calc(100%)] bg-super-light-grey">
          <MapContainer
            center={initialCenter}
            zoom={initialZoom}
            scrollWheelZoom={true}
            style={{ height: '100%', width: '100%' }}
            className="z-0"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {positions.map((pos) => (
              <Marker
                key={pos.id}
                position={[pos.lat, pos.lng]}
                icon={
                  pos.materialStreams.length > 0 || pos.activityTypes.length > 0
                    ? getMarkerIcon(
                      pos.materialStreams,
                      pos.activityTypes,
                      selectedId === pos.id,
                    )
                    : customMarkerIcon
                }
                eventHandlers={{
                  click: () => handleSelectLocation(pos.id, pos.lat, pos.lng),
                }}
              >
                <Popup>
                  <div className="max-w-[280px]">
                    <Text className="font-semibold">{pos.name}</Text>

                    {pos.materialStreams.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {pos.materialStreams.map((stream) => (
                          <span
                            key={stream}
                            className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded"
                          >
                            {formatMaterialStreamLabel(stream, t)}
                          </span>
                        ))}
                      </div>
                    )}

                    {pos.activityTypes.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {pos.activityTypes.map((activity) => (
                          <span
                            key={activity}
                            className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded"
                          >
                            {formatActivityLabel(activity, t)}
                          </span>
                        ))}
                      </div>
                    )}

                    {hasMeaningfulDescription(pos.descriptionHtml) && (
                      <button
                        type="button"
                        className="mt-3 text-xs font-medium text-primary hover:underline md:hidden"
                        onClick={() => {
                          setSelectedId(pos.id)
                          setMapCenter([pos.lat, pos.lng])
                          setIsBottomSheetOpen(true)
                          setIsMobileDescriptionExpanded(true)
                        }}
                      >
                        {t('learnMore')}
                      </button>
                    )}
                  </div>
                </Popup>
              </Marker>
            ))}

            <MapUpdater center={mapCenter} zoom={initialZoom} />
          </MapContainer>
        </div>

        <div className="hidden md:flex z-30 md:fixed right-0 inset-y-0 w-[340px] bg-white shadow-xl flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto">
            <Text
              variant="h3"
              className="text-black! mt-8 md:mt-20 mb-4 text-center px-4"
            >
              {t('pointsOfInterest')}
            </Text>

            <div className="px-4 pb-5">
              <div className="mb-4">
                <Button
                  variant="secondary"
                  onClick={() => setShowFilters((prev) => !prev)}
                  className="w-full"
                >
                  {showFilters ? t('hideFilters') : t('showFilters')}
                </Button>
              </div>

              {showFilters && (
                <div className="mb-5 border border-gray-200 rounded-2xl bg-white p-4">
                  <Text variant="h4" className="text-black! mb-3">
                    {t('filters')}
                  </Text>

                  <div className="mb-4">
                    <Text className="text-sm font-medium mb-2">
                      {t('materialStreamsLabel')}
                    </Text>
                    <div className="flex flex-wrap gap-2">
                      {MATERIAL_STREAM_OPTIONS.map((option) => {
                        const active = selectedMaterialStreams.includes(
                          option.value,
                        )
                        return (
                          <button
                            key={option.value}
                            type="button"
                            className={`px-3 py-1 rounded-full text-xs border transition-colors ${active
                              ? 'bg-primary text-white border-primary'
                              : 'bg-white border-gray-300 text-black'
                              }`}
                            onClick={() =>
                              setSelectedMaterialStreams((prev) =>
                                toggleArrayValue(prev, option.value),
                              )
                            }
                          >
                            {t(option.labelKey)}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="mb-4">
                    <Text className="text-sm font-medium mb-2">
                      {t('typeOfActionsOffers')}
                    </Text>
                    <div className="flex flex-wrap gap-2">
                      {ACTIVITY_TYPE_OPTIONS.map((option) => {
                        const active = selectedActivityTypes.includes(
                          option.value,
                        )
                        return (
                          <button
                            key={option.value}
                            type="button"
                            className={`px-3 py-1 rounded-full text-xs border transition-colors ${active
                              ? 'bg-primary text-white border-primary'
                              : 'bg-white border-gray-300 text-black'
                              }`}
                            onClick={() =>
                              setSelectedActivityTypes((prev) =>
                                toggleArrayValue(prev, option.value),
                              )
                            }
                          >
                            {t(option.labelKey)}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <Text variant="secondary-small">
                      {positions.length} place{positions.length === 1 ? '' : 's'}
                    </Text>
                    <Button variant="secondary" onClick={clearFilters}>
                      {t('clear')}
                    </Button>
                  </div>
                </div>
              )}

              {positions.map((pos) => (
                <div
                  key={pos.id}
                  className={`py-2.5 not-last:border-b flex items-center gap-4 cursor-pointer transition-colors px-2 rounded ${selectedId === pos.id
                    ? 'bg-primary/10 ring-1 ring-primary/20'
                    : 'hover:bg-gray-50'
                    }`}
                  onClick={() => handleSelectLocation(pos.id, pos.lat, pos.lng)}
                >
                  <div
                    className="w-3 shrink-0 aspect-square rounded-full"
                    style={{
                      background:
                        selectedId === pos.id
                          ? getMarkerColor(
                            pos.materialStreams,
                            pos.activityTypes,
                          )
                          : 'transparent',
                      border:
                        selectedId === pos.id
                          ? 'none'
                          : `2px solid ${getMarkerColor(
                            pos.materialStreams,
                            pos.activityTypes,
                          )}`,
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <Text className="text-black! font-bold!">{pos.name}</Text>

                    {pos.materialStreams.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {pos.materialStreams.map((stream) => (
                          <div
                            key={stream}
                            className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded h-fit"
                          >
                            {formatMaterialStreamLabel(stream, t)}
                          </div>
                        ))}
                      </div>
                    )}

                    {pos.activityTypes.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {pos.activityTypes.map((activity) => (
                          <div
                            key={activity}
                            className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded h-fit"
                          >
                            {formatActivityLabel(activity, t)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {positions.length === 0 && (
                <div>
                  <Text variant="secondary-small">
                    No places match the selected filters.
                  </Text>
                </div>
              )}
            </div>
          </div>

          <div className="border-t px-5 py-6 shrink-0 bg-white">
            {selectedStakeholder ? (
              <div className="space-y-3">
                <Text variant="h4" className="text-black!">
                  {selectedStakeholder.name}
                </Text>

                {selectedHasDescription && (
                  <div className="space-y-2">
                    <div
                      className={`text-sm text-gray-700 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg ${isDesktopDescriptionExpanded
                        ? 'max-h-[34vh] overflow-y-auto pr-1'
                        : 'max-h-28 overflow-hidden'
                        }`}
                      dangerouslySetInnerHTML={{
                        __html: selectedStakeholder.descriptionHtml,
                      }}
                    />

                    <button
                      type="button"
                      className="text-xs font-medium text-primary hover:underline"
                      onClick={() =>
                        setIsDesktopDescriptionExpanded((prev) => !prev)
                      }
                    >
                      {isDesktopDescriptionExpanded ? 'Show less' : 'Show more'}
                    </button>
                  </div>
                )}

                {selectedStakeholder.materialStreams.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedStakeholder.materialStreams.map((stream) => (
                      <span
                        key={stream}
                        className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded"
                      >
                        {formatMaterialStreamLabel(stream, t)}
                      </span>
                    ))}
                  </div>
                )}

                {selectedStakeholder.activityTypes.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedStakeholder.activityTypes.map((activity) => (
                      <span
                        key={activity}
                        className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded"
                      >
                        {formatActivityLabel(activity, t)}
                      </span>
                    ))}
                  </div>
                )}

                <Button
                  onClick={handleDirections}
                  disabled={!selectedStakeholder}
                  className="w-full"
                >
                  {t('getDirections')}
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <Text variant="secondary-small">{t('clickToSelect')}</Text>
                <Button disabled className="w-full">
                  {t('getDirections')}
                </Button>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          className="md:hidden fixed left-1/2 -translate-x-1/2 bottom-[calc(64px+env(safe-area-inset-bottom))] bg-white shadow-lg rounded-t-2xl w-[calc(100%-16px)] max-w-md py-3 flex items-center justify-center gap-2 transition-all duration-300 z-40"
          onClick={() => setIsBottomSheetOpen(true)}
          aria-label={t('openMapPanel')}
        >
          <span className="text-sm font-medium text-primary">
            {t('filterOrFindPlaces')}
          </span>

          <span className="text-primary text-lg leading-none" aria-hidden="true">
            ⌃
          </span>
        </button>

        <BottomSheet
          isOpen={isBottomSheetOpen}
          onClose={() => setIsBottomSheetOpen(false)}
          snapPoints={[0.5, 0.85]}
          initialSnap={1}
          handleContent={
            <button
              type="button"
              className="w-full flex items-center justify-center gap-1 text-sm font-medium text-primary"
              onClick={(event) => {
                event.stopPropagation()
                setIsBottomSheetOpen(false)
              }}
              aria-label={t('close')}
            >
              {t('close')}
              <span className="text-base leading-none" aria-hidden="true">
                ⌄
              </span>
            </button>
          }
        >

          {selectedStakeholder && (
            <div className="pt-4 px-2 space-y-3 transition-all duration-300">
              <Text variant="h4" className="text-black!">
                {selectedStakeholder.name}
              </Text>

              {selectedHasDescription && (
                <div className="space-y-2">
                  <div
                    className={`text-sm text-gray-700 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg ${isMobileDescriptionExpanded
                      ? 'max-h-64 overflow-y-auto pr-1'
                      : 'max-h-24 overflow-hidden'
                      }`}
                    dangerouslySetInnerHTML={{
                      __html: selectedStakeholder.descriptionHtml,
                    }}
                  />

                  <button
                    type="button"
                    className="text-xs font-medium text-primary hover:underline"
                    onClick={() =>
                      setIsMobileDescriptionExpanded((prev) => !prev)
                    }
                  >
                    {isMobileDescriptionExpanded ? 'Show less' : 'Show more'}
                  </button>
                </div>
              )}

              {selectedStakeholder.materialStreams.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedStakeholder.materialStreams.map((stream) => (
                    <span
                      key={stream}
                      className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded"
                    >
                      {formatMaterialStreamLabel(stream, t)}
                    </span>
                  ))}
                </div>
              )}

              {selectedStakeholder.activityTypes.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedStakeholder.activityTypes.map((activity) => (
                    <span
                      key={activity}
                      className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded"
                    >
                      {formatActivityLabel(activity, t)}
                    </span>
                  ))}
                </div>
              )}

              <Button
                onClick={handleDirections}
                className="w-full shadow-lg whitespace-normal h-fit py-3 mb-2"
              >
                {t('getDirectionsTo', { name: selectedStakeholder.name })}
              </Button>
            </div>
          )}

          <div className="px-4 pb-[calc(env(safe-area-inset-bottom)+180px)] overflow-y-auto">
            <Text variant="h3" className="text-black! mb-4">
              {t('pointsOfInterest')}
            </Text>

            <div className="mb-4">
              <Button
                variant="secondary"
                onClick={() => setShowFilters((prev) => !prev)}
                className="w-full"
              >
                {showFilters ? t('hideFilters') : t('showFilters')}
              </Button>
            </div>

            {showFilters && (
              <div className="mb-5 border border-gray-200 rounded-2xl bg-white p-4">
                <Text variant="h4" className="text-black! mb-3">
                  {t('filters')}
                </Text>

                <div className="mb-4">
                  <Text className="text-sm font-medium mb-2">
                    {t('materialStreamsLabel')}
                  </Text>
                  <div className="flex flex-wrap gap-2">
                    {MATERIAL_STREAM_OPTIONS.map((option) => {
                      const active = selectedMaterialStreams.includes(
                        option.value,
                      )
                      return (
                        <button
                          key={option.value}
                          type="button"
                          className={`px-3 py-1 rounded-full text-xs border transition-colors ${active
                            ? 'bg-primary text-white border-primary'
                            : 'bg-white border-gray-300 text-black'
                            }`}
                          onClick={() =>
                            setSelectedMaterialStreams((prev) =>
                              toggleArrayValue(prev, option.value),
                            )
                          }
                        >
                          {t(option.labelKey)}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="mb-4">
                  <Text className="text-sm font-medium mb-2">
                    {t('typeOfActionsOffers')}
                  </Text>
                  <div className="flex flex-wrap gap-2">
                    {ACTIVITY_TYPE_OPTIONS.map((option) => {
                      const active = selectedActivityTypes.includes(option.value)
                      return (
                        <button
                          key={option.value}
                          type="button"
                          className={`px-3 py-1 rounded-full text-xs border transition-colors ${active
                            ? 'bg-primary text-white border-primary'
                            : 'bg-white border-gray-300 text-black'
                            }`}
                          onClick={() =>
                            setSelectedActivityTypes((prev) =>
                              toggleArrayValue(prev, option.value),
                            )
                          }
                        >
                          {t(option.labelKey)}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <Text variant="secondary-small">
                    {positions.length} place{positions.length === 1 ? '' : 's'}
                  </Text>
                  <Button variant="secondary" onClick={clearFilters}>
                    {t('clear')}
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {positions.map((pos) => (
                <div
                  key={pos.id}
                  className={`py-3 px-3 border-b flex items-center gap-4 cursor-pointer transition-colors rounded ${selectedId === pos.id
                    ? 'bg-primary/10 ring-1 ring-primary/20'
                    : 'hover:bg-gray-50'
                    }`}
                  onClick={() => handleSelectLocation(pos.id, pos.lat, pos.lng)}
                >
                  <div
                    className="w-3 shrink-0 aspect-square rounded-full"
                    style={{
                      background:
                        selectedId === pos.id
                          ? getMarkerColor(
                            pos.materialStreams,
                            pos.activityTypes,
                          )
                          : 'transparent',
                      border:
                        selectedId === pos.id
                          ? 'none'
                          : `2px solid ${getMarkerColor(
                            pos.materialStreams,
                            pos.activityTypes,
                          )}`,
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <Text className="text-black! font-bold!">{pos.name}</Text>

                    {pos.materialStreams.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {pos.materialStreams.map((stream) => (
                          <div
                            key={stream}
                            className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded h-fit"
                          >
                            {formatMaterialStreamLabel(stream, t)}
                          </div>
                        ))}
                      </div>
                    )}

                    {pos.activityTypes.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {pos.activityTypes.map((activity) => (
                          <div
                            key={activity}
                            className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded h-fit"
                          >
                            {formatActivityLabel(activity, t)}
                          </div>
                        ))}
                      </div>
                    )}


                  </div>
                </div>
              ))}

              {positions.length === 0 && (
                <Text variant="secondary-small">
                  No places match the selected filters.
                </Text>
              )}
            </div>


          </div>
        </BottomSheet>
      </div>
    </StageContent>
  )
}