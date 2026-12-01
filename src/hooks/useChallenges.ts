import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type { Schema } from 'amplify/data/resource'
import { amplifyClient } from '@/utils/amplifyClient'
import { buildEqFilter, listAll, throwIfErrors } from '@/utils/amplifyUtils'

interface FetchChallengesParams {
  [key: string]: string | undefined
  id?: string
  category?: string
  code?: string
  country?: string
}

export function useChallenges({
  enabled = true,
  filter,
  userCountry,
}: {
  enabled?: boolean
  filter?: FetchChallengesParams
  userCountry: string
}) {
  return useQuery({
    queryKey: ['challenge', filter, userCountry],
    queryFn: async () => {
      return await listAll(amplifyClient.models.Challenge.list, {
        filter: buildEqFilter(filter, {
          country: { eq: userCountry },
          isVisible: { eq: true },
        }),
      })
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  })
}

export function useChallengesByCategory({
  enabled = true,
  category,
  country,
}: {
  enabled?: boolean
  category: string
  country: string
}) {
  return useQuery({
    queryKey: ['content', 'challenges', 'category', category, country],
    queryFn: async () => {
      return await listAll(
        (opts) =>
          amplifyClient.models.Challenge.listChallengeByCategory(
            { category: category as Schema['Challenge']['type']['category'] },
            opts as never,
          ),
        { filter: { country: { eq: country }, isVisible: { eq: true } } },
      )
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  })
}

export function useCreateChallenge() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (createData: {
      title: string
      category: 'Food' | 'Electronics' | 'Textile' | 'Packaging'
      startNodeId: string
      country?: string
      startTime?: string
      endTime?: string
    }): Promise<Schema['Challenge']['type']> => {
      const { data, errors } =
        await amplifyClient.models.Challenge.create(createData)

      throwIfErrors(errors)

      return data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['challenge'] })
      queryClient.setQueryData(['challenge', { id: data.id }], [data])
    },
  })
}

export function useUpdateChallenge() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (
      updateData: Schema['Challenge']['updateType'] & { id: string },
    ): Promise<Schema['Challenge']['type']> => {
      const { data, errors } =
        await amplifyClient.models.Challenge.update(updateData)

      throwIfErrors(errors)

      return data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['challenge'] })
      queryClient.invalidateQueries({ queryKey: ['admin-challenge'] })
      queryClient.setQueryData(['challenge', { id: data.id }], [data])
    },
  })
}
