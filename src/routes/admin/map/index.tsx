import { createFileRoute } from '@tanstack/react-router'
import { ArticleEditor } from '@/components/organisms/admin/ArticleEditor'
import { generateHTML } from '@tiptap/html'
import { tiptapExtensions } from '@/utils/tiptapConfig'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMapEvents,
} from 'react-leaflet'
import { toast } from 'sonner'
import type { LatLng, Map as LeafletMap } from 'leaflet'
import type { JSONContent } from '@tiptap/react'
import L from 'leaflet'
import { getUrl } from 'aws-amplify/storage'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { Input } from '@/components/atoms/Input'
import { SectionTab } from '@/components/atoms/SectionTab'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/Dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/Select.tsx'
import {
  useAllMapSettings,
  useMapSettingsMutations,
  useStakeholderMutations,
  useStakeholders,
} from '@/hooks/useStakeholder'
import { customMarkerIcon } from '@/utils/leafletMarker'

export const Route = createFileRoute('/admin/map/')({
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

interface LocationFormData {
  id?: string
  name: string
  description: JSONContent | null
  materialStreams: MaterialStream[]
  activityTypes: ActivityType[]
  country: string
  lat: number
  lon: number
}

type StakeholderMapItem = {
  id: string
  name: string
  country: string
  lat: number
  lon: number
  description: JSONContent | null
  descriptionHtml: string
  materialStreams: MaterialStream[]
  activityTypes: ActivityType[]
}

const MATERIAL_STREAM_OPTIONS: MaterialStream[] = [
  'Food',
  'Electronics',
  'Textile',
  'Packaging',
]

const ACTIVITY_TYPE_OPTIONS: { value: ActivityType; label: string }[] = [
  { value: 'RecycleRight', label: '🏛️ Recycle Right' },
  { value: 'FixItAndCare', label: '🔧 Fix it & Care' },
  { value: 'UseItAgain', label: '♻️ Use it again' },
  { value: 'ShareBorrowSwap', label: '🔄 Share, Borrow & Swap' },
  { value: 'ShopSmart', label: '🌱 Shop Smart' },
  { value: 'EatSmart', label: '🥗 Eat Smart' },
  { value: 'CreateAndUpcycle', label: '🎨 Create & Upcycle' },
  { value: 'LearnAndJoinIn', label: '🎓 Learn & Join in' },
  { value: 'ForKidsAndFamilies', label: '🧒 For Kids & Families' },
]

const COUNTRY_OPTIONS = [
  { value: 'lv', label: 'Latvia' },
  { value: 'no', label: 'Norway' },
  { value: 'de', label: 'Germany' },
  { value: 'gb', label: 'United Kingdom' },
] as const

function getCountryLabel(country: string) {
  return (
    COUNTRY_OPTIONS.find((option) => option.value === country)?.label ||
    country.toUpperCase()
  )
}

function toggleArrayValue<T>(array: T[], value: T): T[] {
  return array.includes(value)
    ? array.filter((item) => item !== value)
    : [...array, value]
}

function normalizeMaterialStreams(location: any): MaterialStream[] {
  if (Array.isArray(location?.materialStreams)) {
    return location.materialStreams as MaterialStream[]
  }

  return []
}

function normalizeActivityTypes(location: any): ActivityType[] {
  if (Array.isArray(location?.activityTypes)) {
    return location.activityTypes as ActivityType[]
  }

  return []
}

function normalizeDescription(value: any): JSONContent | null {
  if (!value) return null

  if (typeof value === 'string') {
    try {
      return JSON.parse(value)
    } catch {
      return null
    }
  }

  return value as JSONContent
}

function renderDescriptionHtml(value: any): string {
  const content = normalizeDescription(value)
  if (!content) return ''

  try {
    return generateHTML(content, tiptapExtensions)
  } catch {
    return ''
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

function getSelectedMarkerIcon() {
  return L.divIcon({
    className: 'custom-map-marker-selected',
    html: `
      <div style="
        width: 24px;
        height: 24px;
        border-radius: 9999px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(255,255,255,0.95);
        box-shadow: 0 0 0 4px rgba(15,118,110,0.18);
      ">
        <div style="
          width: 14px;
          height: 14px;
          border-radius: 9999px;
          background: #0f766e;
          border: 3px solid white;
          box-shadow: 0 2px 8px rgba(0,0,0,0.25);
        "></div>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -10],
  })
}

function MapClickHandler({
  onMapClick,
  mapRef,
}: {
  onMapClick: (latlng: LatLng) => void
  mapRef: React.MutableRefObject<LeafletMap | null>
}) {
  const map = useMapEvents({
    click: (e) => {
      onMapClick(e.latlng)
    },
  })

  useEffect(() => {
    mapRef.current = map
  }, [map, mapRef])

  return null
}

function RouteComponent() {
  const { data: stakeholders, isLoading } = useStakeholders()
  const {
    createStakeholder,
    updateStakeholder,
    deleteStakeholder,
    isCreating,
    isUpdating,
    isDeleting,
  } = useStakeholderMutations()

  const { data: allMapSettings } = useAllMapSettings()
  const { upsertMapSettings, isSaving: isSavingMapSettings } =
    useMapSettingsMutations()

  const mapRef = useRef<LeafletMap | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedLocation, setSelectedLocation] =
    useState<LocationFormData | null>(null)
  const [resolvedStakeholders, setResolvedStakeholders] = useState<
    StakeholderMapItem[]
  >([])

  const [formData, setFormData] = useState<LocationFormData>({
    name: '',
    description: null,
    materialStreams: ['Food'],
    activityTypes: [],
    country: 'lv',
    lat: 56.9496,
    lon: 24.1052,
  })

  const [activeTab, setActiveTab] = useState<'locations' | 'settings'>(
    'locations',
  )
  const [mapSettingsCountry, setMapSettingsCountry] = useState<string>('lv')
  const [visibleCountry, setVisibleCountry] = useState<string>('lv')
  const [mapSettingsForm, setMapSettingsForm] = useState({
    startLat: 56.9496,
    startLon: 24.1052,
    startZoom: 13,
  })

  useEffect(() => {
    let cancelled = false

    async function buildResolvedStakeholders() {
      if (!stakeholders) {
        if (!cancelled) setResolvedStakeholders([])
        return
      }

      const mapped = await Promise.all(
        stakeholders
          .filter((st) => st.geoJson?.lat && st.geoJson.lon)
          .map(async (st) => {
            const description = normalizeDescription(st.description)
            const html = renderDescriptionHtml(description)
            const resolvedHtml = await resolveImageUrlsFromHtml(html)

            return {
              id: st.id,
              name: st.name,
              country: st.country,
              lat: st.geoJson!.lat,
              lon: st.geoJson!.lon,
              description,
              descriptionHtml: resolvedHtml,
              materialStreams: normalizeMaterialStreams(st),
              activityTypes: normalizeActivityTypes(st),
            } satisfies StakeholderMapItem
          }),
      )

      if (!cancelled) {
        setResolvedStakeholders(mapped)
      }
    }

    buildResolvedStakeholders()

    return () => {
      cancelled = true
    }
  }, [stakeholders])

  const visibleStakeholders = useMemo(() => {
    return resolvedStakeholders.filter((item) => item.country === visibleCountry)
  }, [resolvedStakeholders, visibleCountry])

  const selectedStakeholder = useMemo(() => {
    if (!selectedLocation?.id) return null
    return (
      resolvedStakeholders.find((item) => item.id === selectedLocation.id) ||
      null
    )
  }, [resolvedStakeholders, selectedLocation])

  const handleMapClick = (latlng: LatLng) => {
    setFormData((prev) => ({
      ...prev,
      lat: latlng.lat,
      lon: latlng.lng,
      country: visibleCountry,
    }))
    setSelectedLocation(null)
    toast.success(
      `Coordinates set to ${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}`,
    )
  }

  const handleAddNew = () => {
    setSelectedLocation(null)
    setFormData({
      name: '',
      description: null,
      materialStreams: ['Food'],
      activityTypes: [],
      country: visibleCountry,
      lat: mapSettingsForm.startLat,
      lon: mapSettingsForm.startLon,
    })
  }

  const handleEdit = (location: any) => {
    const materialStreams = normalizeMaterialStreams(location)
    const activityTypes = normalizeActivityTypes(location)

    const normalizedLocation: LocationFormData = {
      id: location.id,
      name: location.name,
      description: normalizeDescription(location.description),
      materialStreams: materialStreams.length > 0 ? materialStreams : ['Food'],
      activityTypes,
      country: location.country,
      lat: location.geoJson?.lat || 56.9496,
      lon: location.geoJson?.lon || 24.1052,
    }

    setSelectedLocation(normalizedLocation)
    setFormData(normalizedLocation)
    setVisibleCountry(location.country)

    if (mapRef.current && location.geoJson?.lat && location.geoJson?.lon) {
      mapRef.current.setView([location.geoJson.lat, location.geoJson.lon], 15, {
        animate: true,
      })
    }
  }

  const handleMarkerClick = (location: any) => {
    handleEdit(location)
  }

  const handleDelete = (location: any) => {
    setSelectedLocation({
      id: location.id,
      name: location.name,
      description: normalizeDescription(location.description),
      materialStreams: normalizeMaterialStreams(location),
      activityTypes: normalizeActivityTypes(location),
      country: location.country,
      lat: location.geoJson?.lat || 56.9496,
      lon: location.geoJson?.lon || 24.1052,
    })
    setDeleteDialogOpen(true)
  }

  const confirmDelete = async () => {
    if (!selectedLocation?.id) return

    try {
      await deleteStakeholder(selectedLocation.id)
      toast.success('Location deleted successfully')
      setDeleteDialogOpen(false)
      setSelectedLocation(null)
    } catch (error) {
      toast.error('Failed to delete location')
      console.error('Delete error:', error)
    }
  }

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      toast.error('Name is required')
      return
    }

    if (formData.materialStreams.length === 0) {
      toast.error('Select at least one material stream')
      return
    }

    if (formData.activityTypes.length === 0) {
      toast.error('Select at least one activity type')
      return
    }

    try {
      const payload = {
        name: formData.name,
        description: formData.description
          ? JSON.stringify(formData.description)
          : null,
        materialStreams: formData.materialStreams,
        activityTypes: formData.activityTypes,
        country: formData.country,
        lat: formData.lat,
        lon: formData.lon,
      }

      if (selectedLocation?.id) {
        await updateStakeholder({
          id: selectedLocation.id,
          ...payload,
        })
        toast.success('Location updated successfully')
      } else {
        await createStakeholder(payload)
        toast.success('Location created successfully')
      }

      handleAddNew()
    } catch (error) {
      toast.error('Failed to save location')
      console.error('Save error:', error)
    }
  }

  const handleCancel = () => {
    handleAddNew()
  }

  const handleSetMapStart = () => {
    const center = mapRef.current?.getCenter()
    if (center) {
      setMapSettingsForm((prev) => ({
        ...prev,
        startLat: center.lat,
        startLon: center.lng,
      }))
      toast.success('Map center set as starting position')
    }
  }

  const handleSaveMapSettings = async () => {
    try {
      await upsertMapSettings({
        country: mapSettingsCountry,
        startLat: mapSettingsForm.startLat,
        startLon: mapSettingsForm.startLon,
        startZoom: mapSettingsForm.startZoom,
      })
      toast.success('Map settings saved successfully')
    } catch (error) {
      toast.error('Failed to save map settings')
      console.error('Map settings error:', error)
    }
  }

  const handleLoadMapSettings = (country: string) => {
    const settings = allMapSettings?.find((s) => s.country === country)

    setMapSettingsCountry(country)
    setVisibleCountry(country)

    if (settings) {
      setMapSettingsForm({
        startLat: settings.startLat,
        startLon: settings.startLon,
        startZoom: settings.startZoom || 13,
      })
      if (mapRef.current) {
        mapRef.current.setView(
          [settings.startLat, settings.startLon],
          settings.startZoom || 13,
        )
      }
    } else {
      const fallback =
        country === 'no'
          ? { lat: 59.9139, lon: 10.7522, zoom: 12 }
          : country === 'de'
            ? { lat: 52.52, lon: 13.405, zoom: 12 }
            : country === 'gb'
              ? { lat: 51.5072, lon: -0.1276, zoom: 12 }
              : { lat: 56.9496, lon: 24.1052, zoom: 13 }

      setMapSettingsForm({
        startLat: fallback.lat,
        startLon: fallback.lon,
        startZoom: fallback.zoom,
      })

      if (mapRef.current) {
        mapRef.current.setView([fallback.lat, fallback.lon], fallback.zoom)
      }
    }

    setSelectedLocation(null)
    setFormData((prev) => ({
      ...prev,
      country,
    }))
  }

  useEffect(() => {
    if (!allMapSettings) return
    handleLoadMapSettings(visibleCountry)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allMapSettings])

  const defaultCenter: [number, number] = [56.9496, 24.1052]

  return (
    <div className="flex h-screen">
      <div className="flex-1 relative">
        <div className="absolute top-4 left-4 z-[1000] flex flex-wrap gap-2 max-w-[calc(100%-2rem)]">
          {COUNTRY_OPTIONS.map((country) => (
            <Button
              key={country.value}
              variant={visibleCountry === country.value ? 'primary' : 'secondary'}
              className="h-9 px-3 shadow"
              onClick={() => handleLoadMapSettings(country.value)}
            >
              {country.label}
            </Button>
          ))}
        </div>

        <MapContainer
          center={defaultCenter}
          zoom={13}
          style={{ height: '100%', width: '100%' }}
          scrollWheelZoom={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onMapClick={handleMapClick} mapRef={mapRef} />

          {visibleStakeholders.map((st) => {
            return (
              <Marker
                key={st.id}
                position={[st.lat, st.lon]}
                icon={
                  selectedLocation?.id === st.id
                    ? getSelectedMarkerIcon()
                    : customMarkerIcon
                }
                eventHandlers={{
                  click: () => handleMarkerClick(st),
                }}
              >
                <Popup>
                  <div className="max-w-[280px]">
                    <Text className="font-semibold">{st.name}</Text>

                    <div className="flex flex-wrap gap-1 mt-2">
                      {st.materialStreams.map((stream) => (
                        <span
                          key={stream}
                          className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded"
                        >
                          {stream}
                        </span>
                      ))}
                    </div>
                  </div>
                </Popup>
              </Marker>
            )
          })}
        </MapContainer>
      </div>

      <div className="w-[450px] bg-white shadow-lg flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <div className="p-4 border-b">
            <Text variant="h3" className="text-black! mb-4">
              Map Management
            </Text>

            <div className="mb-4">
              <Text className="text-sm font-medium mb-2">Current map view</Text>
              <div className="flex flex-wrap gap-2">
                {COUNTRY_OPTIONS.map((country) => (
                  <Button
                    key={country.value}
                    variant={
                      visibleCountry === country.value ? 'primary' : 'secondary'
                    }
                    className="h-9 px-3"
                    onClick={() => handleLoadMapSettings(country.value)}
                  >
                    {country.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex gap-6 mb-4 border-b">
              <SectionTab
                label="Locations"
                selected={activeTab === 'locations'}
                onClick={() => setActiveTab('locations')}
              />
              <SectionTab
                label="Settings"
                selected={activeTab === 'settings'}
                onClick={() => setActiveTab('settings')}
              />
            </div>

            {activeTab === 'locations' && (
              <>
                <Text variant="h4" className="text-black! mb-2">
                  {selectedLocation ? 'Edit Location' : 'New Location'}
                </Text>

                <div className="space-y-4">
                  <div>
                    <Text className="text-sm font-medium mb-1">Name *</Text>
                    <Input
                      value={formData.name}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                      placeholder="Location name"
                    />
                  </div>

                  <div>
                    <Text className="text-sm font-medium mb-2">
                      Description
                    </Text>
                    <ArticleEditor
                      content={formData.description}
                      onChange={(content) =>
                        setFormData((prev) => ({
                          ...prev,
                          description: content,
                        }))
                      }
                      contentStorageKey={`stakeholder-${formData.id || 'new'}`}
                    />
                  </div>

                  <div>
                    <Text className="text-sm font-medium mb-2">
                      Material stream(s) *
                    </Text>
                    <div className="space-y-2 border rounded-lg p-3">
                      {MATERIAL_STREAM_OPTIONS.map((option) => (
                        <label
                          key={option}
                          className="flex items-center gap-2 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={formData.materialStreams.includes(option)}
                            onChange={() =>
                              setFormData((prev) => {
                                const updated = toggleArrayValue(
                                  prev.materialStreams,
                                  option,
                                )

                                if (updated.length === 0) {
                                  toast.error(
                                    'At least one material stream must be selected',
                                  )
                                  return prev
                                }

                                return {
                                  ...prev,
                                  materialStreams: updated,
                                }
                              })
                            }
                          />
                          <Text>{option}</Text>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Text className="text-sm font-medium mb-2">
                      Type of actions/offers *
                    </Text>
                    <div className="space-y-2 border rounded-lg p-3 max-h-64 overflow-y-auto">
                      {ACTIVITY_TYPE_OPTIONS.map((option) => (
                        <label
                          key={option.value}
                          className="flex items-start gap-2 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={formData.activityTypes.includes(
                              option.value,
                            )}
                            onChange={() =>
                              setFormData((prev) => ({
                                ...prev,
                                activityTypes: toggleArrayValue(
                                  prev.activityTypes,
                                  option.value,
                                ),
                              }))
                            }
                          />
                          <Text>{option.label}</Text>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Text className="text-sm font-medium mb-1">Country *</Text>
                    <Select
                      value={formData.country}
                      onValueChange={(value: string) =>
                        setFormData((prev) => ({ ...prev, country: value }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gb">United Kingdom</SelectItem>
                        <SelectItem value="no">Norway</SelectItem>
                        <SelectItem value="de">Germany</SelectItem>
                        <SelectItem value="lv">Latvia</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Text className="text-sm font-medium mb-1">
                        Latitude *
                      </Text>
                      <Input
                        type="number"
                        step="any"
                        value={formData.lat}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            lat: parseFloat(e.target.value),
                          }))
                        }
                        placeholder="56.9496"
                      />
                    </div>
                    <div>
                      <Text className="text-sm font-medium mb-1">
                        Longitude *
                      </Text>
                      <Input
                        type="number"
                        step="any"
                        value={formData.lon}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            lon: parseFloat(e.target.value),
                          }))
                        }
                        placeholder="24.1052"
                      />
                    </div>
                  </div>

                  <div className="mb-4">
                    <Text variant="secondary-small" className="mb-4">
                      {selectedLocation
                        ? 'Update the location details below.'
                        : 'Click on the map to set coordinates, or enter them manually.'}
                    </Text>
                  </div>

                  <div className="flex gap-2">
                    {selectedLocation && (
                      <Button
                        variant="secondary"
                        onClick={handleCancel}
                        disabled={isCreating || isUpdating}
                        className="flex-1"
                      >
                        Cancel
                      </Button>
                    )}
                    <Button
                      onClick={handleSubmit}
                      disabled={isCreating || isUpdating}
                      className={selectedLocation ? 'flex-1' : 'w-full'}
                    >
                      {isCreating || isUpdating
                        ? 'Saving...'
                        : selectedLocation
                          ? 'Update'
                          : 'Create'}
                    </Button>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'settings' && (
              <>
                <Text variant="h4" className="text-black! mb-2">
                  Country Map Settings
                </Text>

                <div className="space-y-4">
                  <div>
                    <Text className="text-sm font-medium mb-1">Country *</Text>
                    <Select
                      value={mapSettingsCountry}
                      onValueChange={(value: string) => {
                        setMapSettingsCountry(value)
                        handleLoadMapSettings(value)
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gb">United Kingdom</SelectItem>
                        <SelectItem value="no">Norway</SelectItem>
                        <SelectItem value="de">Germany</SelectItem>
                        <SelectItem value="lv">Latvia</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Text className="text-sm font-medium mb-1">
                        Start Latitude *
                      </Text>
                      <Input
                        type="number"
                        step="any"
                        value={mapSettingsForm.startLat}
                        onChange={(e) =>
                          setMapSettingsForm((prev) => ({
                            ...prev,
                            startLat: parseFloat(e.target.value),
                          }))
                        }
                        placeholder="56.9496"
                      />
                    </div>
                    <div>
                      <Text className="text-sm font-medium mb-1">
                        Start Longitude *
                      </Text>
                      <Input
                        type="number"
                        step="any"
                        value={mapSettingsForm.startLon}
                        onChange={(e) =>
                          setMapSettingsForm((prev) => ({
                            ...prev,
                            startLon: parseFloat(e.target.value),
                          }))
                        }
                        placeholder="24.1052"
                      />
                    </div>
                  </div>

                  <div>
                    <Text className="text-sm font-medium mb-1">
                      Start Zoom Level *
                    </Text>
                    <Input
                      type="number"
                      min="1"
                      max="18"
                      value={mapSettingsForm.startZoom}
                      onChange={(e) =>
                        setMapSettingsForm((prev) => ({
                          ...prev,
                          startZoom: parseInt(e.target.value),
                        }))
                      }
                      placeholder="13"
                    />
                  </div>

                  <div className="mb-4">
                    <Text variant="secondary-small">
                      Pan/zoom the map to your desired starting view, then click
                      "Set Current View" to capture it.
                    </Text>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      onClick={handleSetMapStart}
                      className="flex-1"
                    >
                      Set Current View
                    </Button>
                    <Button
                      onClick={handleSaveMapSettings}
                      disabled={isSavingMapSettings}
                      className="flex-1"
                    >
                      {isSavingMapSettings ? 'Saving...' : 'Save'}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>

          {activeTab === 'settings' && (
            <div className="p-4">
              <Text variant="h4" className="text-black! mb-3">
                Configured Countries
              </Text>
              {allMapSettings?.length === 0 ? (
                <Text className="text-center text-grey py-2">
                  No map settings configured yet
                </Text>
              ) : (
                <div className="space-y-2">
                  {allMapSettings?.map((settings) => (
                    <div
                      key={settings.country}
                      className={`flex flex-col gap-2 p-3 border rounded-lg cursor-pointer transition-colors ${mapSettingsCountry === settings.country
                        ? 'bg-primary/10 border-primary'
                        : 'hover:bg-gray-50'
                        }`}
                      onClick={() => {
                        setMapSettingsCountry(settings.country)
                        handleLoadMapSettings(settings.country)
                      }}
                    >
                      <div className="flex items-start justify-between">
                        <Text className="text-black! font-bold text-sm">
                          {getCountryLabel(settings.country)}
                        </Text>
                        <span className="px-2 py-0.5 bg-gray-100 text-grey text-xs rounded">
                          {settings.country}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <Text variant="secondary-small">
                          Lat: {settings.startLat.toFixed(4)}
                        </Text>
                        <Text variant="secondary-small">
                          Lon: {settings.startLon.toFixed(4)}
                        </Text>
                        <Text variant="secondary-small">
                          Zoom: {settings.startZoom || 13}
                        </Text>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'locations' && (
            <div className="p-4">
              <div className="mb-3">
                <Text variant="h4" className="text-black! mb-1">
                  {getCountryLabel(visibleCountry)} locations
                </Text>
                <Text variant="secondary-small">
                  Showing only locations for the currently selected map view.
                </Text>
              </div>

              {isLoading ? (
                <Text className="text-center py-2">Loading...</Text>
              ) : visibleStakeholders.length === 0 ? (
                <Text className="text-center text-grey py-2">
                  No locations yet for {getCountryLabel(visibleCountry)}
                </Text>
              ) : (
                <div className="space-y-2">
                  {visibleStakeholders.map((st) => {
                    return (
                      <div
                        key={st.id}
                        className={`flex flex-col gap-2 p-3 border rounded-lg cursor-pointer transition-colors ${selectedLocation?.id === st.id
                          ? 'bg-primary/10 border-primary ring-1 ring-primary/20'
                          : 'hover:bg-gray-50'
                          }`}
                        onClick={() => handleEdit(st)}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <Text className="text-black! font-bold text-sm">
                              {st.name}
                            </Text>
                          </div>

                          <div className="flex items-center gap-2 mt-2">
                            <span className="px-2 py-0.5 bg-gray-100 text-grey text-xs rounded">
                              {st.country}
                            </span>
                          </div>
                        </div>

                        {st.descriptionHtml && (
                          <div
                            className="text-sm mt-1 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg"
                            dangerouslySetInnerHTML={{
                              __html: st.descriptionHtml,
                            }}
                          />
                        )}

                        <div className="flex flex-wrap gap-2">
                          {st.materialStreams.map((stream) => (
                            <span
                              key={stream}
                              className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded"
                            >
                              {stream}
                            </span>
                          ))}
                        </div>

                        {st.activityTypes.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {st.activityTypes.map((activity) => (
                              <span
                                key={activity}
                                className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded"
                              >
                                {activity}
                              </span>
                            ))}
                          </div>
                        )}

                        <Button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDelete(st)
                          }}
                          variant="outline"
                          className="text-xs h-7 px-2 bg-red-50 text-red-600 hover:bg-red-100"
                        >
                          Delete
                        </Button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Location</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{selectedLocation?.name}"? This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmDelete}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}