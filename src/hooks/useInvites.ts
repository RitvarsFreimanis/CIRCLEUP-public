import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import type { Schema } from 'amplify/data/resource'

import { amplifyClient } from '@/utils/amplifyClient'
import { throwIfErrors } from '@/utils/amplifyUtils'
import { AMPLIFY_LIST_LIMIT } from '@/constants/amplify'
import { useAppContext } from '@/hooks/useAppContext'

type UpdateInviteInput = Schema['Invite']['updateType']

interface UseInvitesParams extends Omit<UpdateInviteInput, 'id'> {
  inviterId?: string | { ne?: string; eq?: string }
  inviteeId?: string | { ne?: string; eq?: string }
  status?: 'pending' | 'accepted' | 'rejected' | { ne?: string; eq?: string }
  resourceType?: 'household' | 'group' | { ne?: string; eq?: string }
  resourceId?: string | { ne?: string; eq?: string }
}

interface UseInvitesOptions {
  enabled?: boolean
  inviteId?: string
  filter?: UseInvitesParams
}

export function useInvites({
  enabled = true,
  inviteId,
  filter,
}: UseInvitesOptions = {}) {
  const context = useAppContext()
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ['invites', filter],
    queryFn: async () => {
      const filterLocal: Record<string, Record<string, unknown>> = {}

      if (filter) {
        for (const key in filter) {
          const value = filter[key as keyof typeof filter]
          if (value !== undefined) {
            if (typeof value === 'object' && value !== null) {
              filterLocal[key] = value as Record<string, unknown>
            } else {
              filterLocal[key] = { eq: value }
            }
          }
        }
      }

      const { data, errors } = await amplifyClient.models.Invite.list({
        filter: Object.keys(filterLocal).length ? filterLocal : undefined,
        limit: AMPLIFY_LIST_LIMIT,
      })

      throwIfErrors(errors)

      return data.map((invite) => ({
        ...invite,
        inviteData:
          typeof invite.inviteData === 'string'
            ? JSON.parse(invite.inviteData)
            : invite.inviteData,
      }))
    },
    enabled: enabled && !!context.token && !inviteId,
  })

  const inviteByIdQuery = useQuery({
    queryKey: ['invite', inviteId],
    queryFn: async () => {
      if (!inviteId) return null
      const { data, errors } = await amplifyClient.models.Invite.get({
        id: inviteId,
      })

      throwIfErrors(errors)

      if (!data) return null

      return {
        ...data,
        inviteData:
          typeof data.inviteData === 'string'
            ? JSON.parse(data.inviteData)
            : data.inviteData,
      }
    },
    enabled: !!inviteId,
  })

  const createMutation = useMutation({
    mutationFn: async ({
      inviteData,
      ...createData
    }: {
      inviteeId?: string
      inviterId: string
      resourceType: 'household' | 'group'
      resourceId: string
      accessType: 'member' | 'admin'
      inviteData?: { message?: string }
      status?: 'pending' | 'accepted' | 'rejected'
    }) => {
      const { data, errors } = await amplifyClient.models.Invite.create({
        status: 'pending',
        ...createData,
        inviteData: inviteData ? JSON.stringify(inviteData) : undefined,
      })

      throwIfErrors(errors)

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invites'] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({
      inviteData,
      ...updateData
    }: {
      id: string
      inviteeId?: string
      status?: 'pending' | 'accepted' | 'rejected'
      respondedAt?: string
      inviteData?: { message?: string }
    }) => {
      const { data, errors } = await amplifyClient.models.Invite.update({
        ...updateData,
        inviteData: inviteData ? JSON.stringify(inviteData) : undefined,
      })

      throwIfErrors(errors)

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invites'] })
      queryClient.invalidateQueries({ queryKey: ['invite'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { data, errors } = await amplifyClient.models.Invite.delete({ id })

      throwIfErrors(errors)

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invites'] })
    },
  })

  return {
    ...query,
    inviteById: inviteByIdQuery.data,
    isInviteByIdLoading: inviteByIdQuery.isLoading,
    inviteByIdError: inviteByIdQuery.error,
    createInvite: createMutation.mutate,
    createInviteAsync: createMutation.mutateAsync,
    updateInvite: updateMutation.mutate,
    updateInviteAsync: updateMutation.mutateAsync,
    deleteInvite: deleteMutation.mutate,
    deleteInviteAsync: deleteMutation.mutateAsync,
  }
}
