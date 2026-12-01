import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schema } from 'amplify/data/resource'
import { amplifyClient } from '@/utils/amplifyClient'
import { buildEqFilter, throwIfErrors } from '@/utils/amplifyUtils'
import { AMPLIFY_LIST_LIMIT } from '@/constants/amplify'
import { useAppContext } from '@/hooks/useAppContext'

type StakeholderCategory = 'Food' | 'Electronics' | 'Textile' | 'Packaging'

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

type StakeholderFilter = Partial<{
  country: string
  category: StakeholderCategory
}>

interface UseStakeholdersOptions {
  enabled?: boolean
  filter?: StakeholderFilter
}

function normalizeMaterialStreams(item: any): MaterialStream[] {
  if (Array.isArray(item.materialStreams)) {
    return item.materialStreams as MaterialStream[]
  }

  return item.category ? [item.category as MaterialStream] : []
}

function normalizeActivityTypes(item: any): ActivityType[] {
  if (Array.isArray(item.activityTypes)) {
    return item.activityTypes as ActivityType[]
  }

  return []
}

export function useStakeholders({
  enabled = true,
  filter = {},
}: UseStakeholdersOptions = {}) {
  const context = useAppContext()

  const query = useQuery({
    queryKey: ['stakeholders', filter],
    queryFn: async () => {
      const { data, errors } = await amplifyClient.models.Stakeholder.list({
        filter: buildEqFilter(filter),
        limit: AMPLIFY_LIST_LIMIT,
      })

      throwIfErrors(errors)

      return data.map((item) => ({
        ...item,
        geoJson: item.geoJson
          ? (() => {
            try {
              const parsed = JSON.parse(String(item.geoJson))
              return {
                lat: parsed.lat,
                lon: parsed.lon,
              }
            } catch {
              return null
            }
          })()
          : null,
        materialStreams: normalizeMaterialStreams(item),
        activityTypes: normalizeActivityTypes(item),
      }))
    },
    enabled: enabled && !!context.token,
  })

  return query
}

interface CreateStakeholderInput {
  name: string
  description?: string
  category: StakeholderCategory
  materialStreams: MaterialStream[]
  activityTypes: ActivityType[]
  country: string
  lat: number
  lon: number
}

interface UpdateStakeholderInput {
  id: string
  name?: string
  description?: string
  category?: StakeholderCategory
  materialStreams?: MaterialStream[]
  activityTypes?: ActivityType[]
  country?: string
  lat?: number
  lon?: number
}

export function useStakeholderMutations() {
  const queryClient = useQueryClient()

  const createMutation = useMutation({
    mutationFn: async (input: CreateStakeholderInput) => {
      const { lat, lon, ...rest } = input
      const geoJson = JSON.stringify({ lat, lon })

      const { data, errors } = await amplifyClient.models.Stakeholder.create({
        ...rest,
        geoJson,
      })

      throwIfErrors(errors)

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stakeholders'] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: async (input: UpdateStakeholderInput) => {
      const { id, lat, lon, ...rest } = input
      const updateData: Record<string, unknown> = { ...rest }

      if (lat !== undefined && lon !== undefined) {
        updateData.geoJson = JSON.stringify({ lat, lon })
      }

      const { data, errors } = await amplifyClient.models.Stakeholder.update({
        id,
        ...updateData,
      })

      throwIfErrors(errors)

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stakeholders'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { data, errors } = await amplifyClient.models.Stakeholder.delete({
        id,
      })

      throwIfErrors(errors)

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stakeholders'] })
    },
  })

  return {
    createStakeholder: createMutation.mutateAsync,
    updateStakeholder: updateMutation.mutateAsync,
    deleteStakeholder: deleteMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  }
}

export function useMapSettings(country?: string) {
  const context = useAppContext()

  const query = useQuery({
    queryKey: ['mapSettings', country],
    queryFn: async () => {
      if (!country) return null

      const { data, errors } = await amplifyClient.models.MapSettings.get({
        country,
      })

      throwIfErrors(errors)

      return data
    },
    enabled: !!context.token && !!country,
  })

  return query
}

export function useAllMapSettings() {
  const context = useAppContext()

  const query = useQuery({
    queryKey: ['mapSettings'],
    queryFn: async () => {
      const { data, errors } = await amplifyClient.models.MapSettings.list({
        limit: AMPLIFY_LIST_LIMIT,
      })

      throwIfErrors(errors)

      return data
    },
    enabled: !!context.token,
  })

  return query
}

interface MapSettingsInput {
  country: string
  startLat: number
  startLon: number
  startZoom?: number
}

export function useMapSettingsMutations() {
  const queryClient = useQueryClient()

  const upsertMutation = useMutation({
    mutationFn: async (input: MapSettingsInput) => {
      const existing = await amplifyClient.models.MapSettings.get({
        country: input.country,
      })

      if (existing.data) {
        const { data, errors } = await amplifyClient.models.MapSettings.update({
          country: input.country,
          startLat: input.startLat,
          startLon: input.startLon,
          startZoom: input.startZoom,
        })

        throwIfErrors(errors)

        return data
      } else {
        const { data, errors } = await amplifyClient.models.MapSettings.create({
          country: input.country,
          startLat: input.startLat,
          startLon: input.startLon,
          startZoom: input.startZoom || 13,
        })

        throwIfErrors(errors)

        return data
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mapSettings'] })
    },
  })

  return {
    upsertMapSettings: upsertMutation.mutateAsync,
    isSaving: upsertMutation.isPending,
  }
}