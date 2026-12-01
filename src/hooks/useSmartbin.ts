import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import type {
  SmartbinTimeSeriesData,
  TimeRange,
  UpdateSmartbinPayload,
} from '@/types/smartbin'
import type { Schema } from 'amplify/data/resource'

import { amplifyClient } from '@/utils/amplifyClient'
import { throwIfErrors } from '@/utils/amplifyUtils'

type SmartBinCategory =
  | 'General'
  | 'Food'
  | 'Electronics'
  | 'Textile'
  | 'Packaging'

type SmartBinCleanupRange = 'hour' | 'day' | 'week' | 'all'

type CreateSmartBinInput = {
  id?: string
  householdId: string
  name: string
  category?: SmartBinCategory
}

type UpdateSmartBinInput = {
  id: string
  householdId?: string
  name?: string
  category?: SmartBinCategory
}

type DeleteSmartBinInput = {
  id: string
  deleteData?: boolean
}

type CleanupSmartBinDataInput = {
  id: string
  range: SmartBinCleanupRange
}

interface UseSmartBinParams extends Omit<UpdateSmartBinInput, 'id'> {
  id?: string
}

export function useSmartbins({
  filter,
  enabled = true,
}: {
  enabled?: boolean
  filter?: UseSmartBinParams
} = {}) {
  const queryClient = useQueryClient()

  const smartbinQuery = useQuery({
    queryKey: ['smartbins', filter],
    queryFn: async () => {
      const result = await amplifyClient.mutations.manageSmartbins({
        operation: 'LIST',
      })

      throwIfErrors(result.errors)

      if (!result.data?.success) {
        throw new Error(result.data?.error || 'Failed to fetch SmartBins')
      }

      const parsedData =
        typeof result.data.data === 'string'
          ? JSON.parse(result.data.data)
          : result.data.data

      return parsedData as Array<Schema['SmartBin']['type']>
    },
    enabled,
    staleTime: 60 * 1000,
  })

  const createMutation = useMutation({
    mutationFn: async (createData: CreateSmartBinInput) => {
      const cleanInput: Record<string, unknown> = {
        householdId: createData.householdId,
        name: createData.name,
      }

      if (createData.id) {
        cleanInput.id = createData.id
      }

      if (createData.category) {
        cleanInput.category = createData.category
      }

      const result = await amplifyClient.mutations.manageSmartbins({
        operation: 'CREATE',
        input: JSON.stringify(cleanInput),
      })

      if (result.errors) {
        console.error('Mutation errors:', result.errors)
        throw new Error(result.errors[0].message)
      }

      if (!result.data?.success) {
        throw new Error(result.data?.error || 'Failed to create SmartBin')
      }

      const parsedData =
        typeof result.data.data === 'string'
          ? JSON.parse(result.data.data)
          : result.data.data

      return parsedData
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['smartbins'] })
      toast.success('SmartBin added successfully!')
    },
    onError: (e) => {
      toast.error(
        e instanceof Error
          ? e.message
          : 'Something went wrong while adding SmartBin',
      )
    },
  })

  const updateMutation = useMutation({
    mutationFn: async (updateData: UpdateSmartbinPayload) => {
      const result = await amplifyClient.mutations.manageSmartbins({
        operation: 'UPDATE',
        input: JSON.stringify(updateData),
      })

      throwIfErrors(result.errors)

      if (!result.data?.success) {
        throw new Error(result.data?.error || 'Failed to update SmartBin')
      }

      const parsedData =
        typeof result.data.data === 'string'
          ? JSON.parse(result.data.data)
          : result.data.data

      return parsedData
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['smartbins'] })
      queryClient.invalidateQueries({ queryKey: ['smartbinMetrics'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (deleteData: DeleteSmartBinInput) => {
      const result = await amplifyClient.mutations.manageSmartbins({
        operation: 'DELETE',
        id: deleteData.id,
        input: JSON.stringify({
          deleteData: deleteData.deleteData ?? false,
        }),
      })

      throwIfErrors(result.errors)

      if (!result.data?.success) {
        throw new Error(result.data?.error || 'Failed to delete SmartBin')
      }

      const parsedData =
        typeof result.data.data === 'string'
          ? JSON.parse(result.data.data)
          : result.data.data

      return parsedData
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['smartbins'] })
      queryClient.invalidateQueries({ queryKey: ['smartbinMetrics'] })
      toast.success('SmartBin removed successfully!')
    },
    onError: (e) => {
      console.log(e)
      toast.error('Something went wrong while removing SmartBin', {
        description: String(e),
      })
    },
  })

  const cleanupDataMutation = useMutation({
    mutationFn: async (cleanupData: CleanupSmartBinDataInput) => {
      const result = await amplifyClient.mutations.manageSmartbins({
        operation: 'CLEANUP_DATA',
        id: cleanupData.id,
        input: JSON.stringify({
          range: cleanupData.range,
        }),
      })

      throwIfErrors(result.errors)

      if (!result.data?.success) {
        throw new Error(
          result.data?.error || 'Failed to start SmartBin data cleanup',
        )
      }

      const parsedData =
        typeof result.data.data === 'string'
          ? JSON.parse(result.data.data)
          : result.data.data

      return parsedData
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['smartbinMetrics'] })
    },
    onError: (e) => {
      console.log(e)
      toast.error('Something went wrong while cleaning SmartBin data', {
        description: String(e),
      })
    },
  })

  return {
    ...smartbinQuery,

    createSmartbin: createMutation.mutate,
    createSmartbinAsync: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    createError: createMutation.error,

    updateSmartbin: updateMutation.mutate,
    updateSmartbinAsync: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updateError: updateMutation.error,

    deleteSmartbin: deleteMutation.mutate,
    deleteSmartbinAsync: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
    deleteError: deleteMutation.error,

    cleanupSmartbinData: cleanupDataMutation.mutate,
    cleanupSmartbinDataAsync: cleanupDataMutation.mutateAsync,
    isCleaningData: cleanupDataMutation.isPending,
    cleanupDataError: cleanupDataMutation.error,
  }
}

export function useSmartbinMetrics(
  binId: string | undefined,
  timeRange: TimeRange = 'daily',
  enabled: boolean = true,
) {
  const metricsQuery = useQuery({
    queryKey: ['smartbinMetrics', binId, timeRange],
    queryFn: async () => {
      if (!binId) throw new Error('Bin ID is required')

      const result = await amplifyClient.queries.getSmartbinMetrics({
        binId,
        timeRange,
      })

      throwIfErrors(result.errors)

      if (!result.data?.success) {
        throw new Error(result.data?.error || 'Failed to fetch metrics')
      }

      const responseData = result.data.data

      if (!responseData) {
        return []
      }

      if (Array.isArray(responseData)) {
        return responseData as Array<SmartbinTimeSeriesData>
      }

      if (typeof responseData === 'string') {
        try {
          const parsed = JSON.parse(responseData)
          return Array.isArray(parsed) ? parsed : []
        } catch {
          return []
        }
      }

      return []
    },
    enabled: enabled && !!binId,
    staleTime: 5 * 60 * 1000,
    retry: 2,
  })

  return {
    data: metricsQuery.data || [],
    isLoading: metricsQuery.isLoading,
    isError: metricsQuery.isError,
    error: metricsQuery.error,
    refetch: metricsQuery.refetch,
  }
}