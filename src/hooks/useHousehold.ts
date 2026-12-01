import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'
import { useAppContext } from '@/hooks/useAppContext'
import { amplifyClient } from '@/utils/amplifyClient'
import { throwIfErrors } from '@/utils/amplifyUtils'

type UpdateHouseholdInput = Schema['Household']['updateType']

interface UseHouseholdOptions {
  id?: string
  enabled?: boolean
}

export function useHousehold({ id, enabled = true }: UseHouseholdOptions = {}) {
  const context = useAppContext()

  return useQuery({
    queryKey: ['household', id],
    queryFn: async () => {
      const { data, errors } = await amplifyClient.models.Household.get({
        id: id!,
      })
      throwIfErrors(errors)
      return data
    },
    enabled: enabled && !!context.userId && !!id,
    staleTime: 60 * 1000,
  })
}

export function useCreateHousehold() {
  const context = useAppContext()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: { name: string }) => {
      const { data: householdData, errors: householdErrors } =
        await amplifyClient.models.Household.create({
          name: input.name,
          ownerId: context.userId,
        })

      throwIfErrors(householdErrors)

      const { errors: profileErrors } =
        await amplifyClient.models.UserProfile.update({
          id: context.userId,
          householdId: householdData.id,
        })

      throwIfErrors(profileErrors)

      return householdData
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['household'] })
      queryClient.invalidateQueries({ queryKey: ['userProfile'] })
    },
    onError: (e) => {
      toast.error('Failed to create household', { description: String(e) })
    },
  })
}

export function useUpdateHousehold() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: UpdateHouseholdInput) => {
      const { data, errors } = await amplifyClient.models.Household.update({
        id: input.id,
        name: input.name,
      })

      throwIfErrors(errors)

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['household'] })
    },
    onError: (e) => {
      toast.error('Failed to update household', { description: String(e) })
    },
  })
}

export function useDeleteHousehold() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { errors } = await amplifyClient.models.Household.delete({ id })

      throwIfErrors(errors)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['household'] })
      queryClient.invalidateQueries({ queryKey: ['userProfile'] })
    },
    onError: (e) => {
      toast.error('Failed to delete household', { description: String(e) })
    },
  })
}
