import { useRouter } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { uploadData } from 'aws-amplify/storage'
import { toast } from 'sonner'
import type { Schema } from 'amplify/data/resource'
import { amplifyClient } from '@/utils/amplifyClient'
import { buildEqFilter, listAll, throwIfErrors } from '@/utils/amplifyUtils'
import { useAppContext } from '@/hooks/useAppContext'

type Group = Schema['Group']['type']
type GroupMember = Schema['GroupMember']['type']
type GroupMemberRole = NonNullable<GroupMember['role']>

interface UseGroupsFilter {
  id?: string
  ids?: Array<string>
  creatorId?: string
  country?: string
}

interface UseGroupMembersFilter {
  groupId?: string
  userId?: string
  role?: GroupMemberRole
}

interface GroupWithMembership extends Group {
  membership: GroupMember
  memberCount?: number
}

export function useGroups({
  enabled = true,
  filter,
}: {
  enabled?: boolean
  filter?: UseGroupsFilter
} = {}) {
  const context = useAppContext()

  return useQuery({
    queryKey: ['groups', filter],
    queryFn: async () => {
      if (filter?.id) {
        const { data, errors } = await amplifyClient.models.Group.get({
          id: filter.id,
        })
        throwIfErrors(errors)
        return data ? [data] : []
      }

      if (filter?.ids && filter.ids.length > 0) {
        const results = await Promise.all(
          filter.ids.map((id) => amplifyClient.models.Group.get({ id })),
        )
        return results
          .filter((r) => !r.errors && r.data)
          .map((r) => r.data as Group)
      }

      return await listAll(amplifyClient.models.Group.list, {
        filter: buildEqFilter({
          creatorId: filter?.creatorId,
          country: filter?.country,
        }),
      })
    },
    enabled: enabled && !!context.userId,
    staleTime: 60 * 1000,
  })
}

export function useCreateGroup() {
  const context = useAppContext()
  const queryClient = useQueryClient()

  return useMutation<
    Group,
    Error,
    {
      name: string
      description?: string
      iconFile?: File
    }
  >({
    mutationFn: async ({ iconFile, ...input }) => {
      let iconFileName: string | undefined

      if (iconFile) {
        const ext = iconFile.name.split('.').pop() || 'png'
        iconFileName = `icon.${ext}`
      }

      const { data: groupData, errors: groupErrors } =
        await amplifyClient.models.Group.create({
          name: input.name,
          description: input.description,
          iconFileName,
          country: context.userCountry,
          creatorId: context.userId,
          createdAt: new Date().toISOString(),
          ...(iconFileName && {
            iconModerationStatus: 'PENDING',


          }),
        })

      if (groupErrors) {
        throw new Error(groupErrors.map((e) => e.message).join(', '))
      }

      if (!groupData) {
        throw new Error('Failed to create group')
      }

      const { errors: memberErrors } =
        await amplifyClient.models.GroupMember.create({
          userId: context.userId,
          groupId: groupData.id,
          role: 'admin',
          joinedAt: new Date().toISOString(),
        })

      if (memberErrors) {
        await amplifyClient.models.Group.delete({ id: groupData.id })
        throw new Error(
          'Failed to add creator as admin: ' +
          memberErrors.map((e) => e.message).join(', '),
        )
      }

      if (iconFile && iconFileName) {
        await uploadData({
          path: `groups/${groupData.id}/${iconFileName}`,
          data: iconFile,
          options: { contentType: iconFile.type },
        }).result

        try {
          await amplifyClient.mutations.moderateImage({
            resourceType: 'Group',
            resourceId: groupData.id,
          })
        } catch (e) {
          console.error('Moderation trigger failed:', e)
        }
      }

      await amplifyClient.mutations.awardBadges({
        userId: context.userId,
        context: 'group_joined',
      })

      return groupData
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] })
      queryClient.invalidateQueries({ queryKey: ['groupMembers'] })
      queryClient.invalidateQueries({ queryKey: ['userGroups'] })
    },
    onError: (e) => {
      toast.error('Failed to create group', { description: String(e) })
    },
  })
}

export function useUpdateGroup() {
  const queryClient = useQueryClient()

  return useMutation<
    Group,
    Error,
    {
      id: string
      name?: string
      description?: string
      iconFile?: File
    }
  >({
    mutationFn: async ({ iconFile, ...input }) => {
      let iconFileName: string | undefined

      if (iconFile) {
        const ext = iconFile.name.split('.').pop() || 'png'
        iconFileName = `icon.${ext}`
      }

      const updateData: Partial<Schema['Group']['updateType']> & {
        id: string
      } = { id: input.id }

      if (input.name !== undefined) {
        updateData.name = input.name
      }

      if (input.description !== undefined) {
        updateData.description = input.description
      }

      if (iconFileName) {
        updateData.iconFileName = iconFileName

        updateData.iconModerationStatus = 'PENDING'


      }

      const { data, errors } =
        await amplifyClient.models.Group.update(updateData)

      throwIfErrors(errors)

      if (!data) {
        throw new Error('Failed to update group')
      }

      if (iconFile && iconFileName) {
        await uploadData({
          path: `groups/${input.id}/${iconFileName}`,
          data: iconFile,
          options: { contentType: iconFile.type },
        }).result

        try {
          await amplifyClient.mutations.moderateImage({
            resourceType: 'Group',
            resourceId: input.id,
          })
        } catch (e) {
          console.error('Moderation trigger failed:', e)
        }
      }

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] })
      queryClient.invalidateQueries({ queryKey: ['userGroups'] })
    },
    onError: (e) => {
      toast.error('Failed to update group', { description: String(e) })
    },
  })
}

export function useDeleteGroup() {
  const queryClient = useQueryClient()

  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      const { errors } = await amplifyClient.models.Group.delete({ id })

      throwIfErrors(errors)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] })
      queryClient.invalidateQueries({ queryKey: ['groupMembers'] })
    },
    onError: (e) => {
      toast.error('Failed to delete group', { description: String(e) })
    },
  })
}

export function useGroupMembers({
  enabled = true,
  filter,
}: {
  enabled?: boolean
  filter?: UseGroupMembersFilter
} = {}) {
  const context = useAppContext()

  return useQuery({
    queryKey: ['groupMembers', filter],
    queryFn: async () => {
      return await listAll(amplifyClient.models.GroupMember.list, {
        filter: buildEqFilter({
          groupId: filter?.groupId,
          userId: filter?.userId,
          role: filter?.role,
        }),
      })
    },
    enabled: enabled && !!context.userId,
    staleTime: 60 * 1000,
  })
}

export function useGroupMembership({
  groupId,
  enabled = true,
}: {
  groupId?: string
  enabled?: boolean
}) {
  const context = useAppContext()

  return useQuery({
    queryKey: ['groupMembership', context.userId, groupId],
    queryFn: async () => {
      if (!groupId) return null

      const { data, errors } = await amplifyClient.models.GroupMember.get({
        userId: context.userId,
        groupId,
      })

      throwIfErrors(errors)

      return data
    },
    enabled: enabled && !!context.userId && !!groupId,
    staleTime: 60 * 1000,
  })
}

export function useJoinGroup() {
  const router = useRouter()
  const context = useAppContext()
  const queryClient = useQueryClient()

  return useMutation<GroupMember, Error, { groupId: string }>({
    mutationFn: async ({ groupId }) => {
      const { data: existing } = await amplifyClient.models.GroupMember.get({
        userId: context.userId,
        groupId,
      })

      if (existing) {
        throw new Error('Already a member of this group')
      }

      const { data, errors } = await amplifyClient.models.GroupMember.create({
        userId: context.userId,
        groupId,
        role: 'member',
        joinedAt: new Date().toISOString(),
      })

      throwIfErrors(errors)

      if (!data) {
        throw new Error('Failed to join group')
      }

      await amplifyClient.mutations.awardBadges({
        userId: context.userId,
        context: 'group_joined',
      })

      return data
    },
    onSuccess: ({ groupId }) => {
      queryClient.invalidateQueries({ queryKey: ['groupMembers'] })
      queryClient.invalidateQueries({ queryKey: ['groups'] })
      router.navigate({ to: '/profile/groups/$groupId', params: { groupId } })
    },
    onError: (e) => {
      toast.error('Failed to join group', { description: String(e) })
    },
  })
}

export function useManageGroupMember() {
  const queryClient = useQueryClient()

  return useMutation<
    { success: boolean; error?: string },
    Error,
    {
      operation: 'REMOVE' | 'TRANSFER_ADMIN' | 'LEAVE' | 'DELETE'
      groupId: string
      targetUserId?: string
    }
  >({
    mutationFn: async ({ operation, groupId, targetUserId }) => {
      const result = await amplifyClient.mutations.manageGroupMember({
        operation,
        groupId,
        targetUserId,
      })

      throwIfErrors(result.errors)

      if (!result.data?.success) {
        throw new Error(result.data?.error || 'Operation failed')
      }

      return { success: true }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groupMembers'] })
      queryClient.invalidateQueries({ queryKey: ['groups'] })
    },
    onError: (e) => {
      toast.error('Operation failed', { description: String(e) })
    },
  })
}

export function useUserGroups({ enabled = true }: { enabled?: boolean } = {}) {
  const context = useAppContext()

  return useQuery({
    queryKey: ['userGroups', context.userId],
    queryFn: async () => {
      const memberships = await listAll(amplifyClient.models.GroupMember.list, {
        filter: { userId: { eq: context.userId } },
      })

      if (memberships.length === 0) {
        return {
          joinedGroups: [] as Array<GroupWithMembership>,
          adminGroups: [] as Array<GroupWithMembership>,
          allGroups: [] as Array<GroupWithMembership>,
        }
      }

      const groupIds = (memberships as any[]).map((m: any) => m.groupId)
      const groupResults = await Promise.all(
        groupIds.map((id) => amplifyClient.models.Group.get({ id })),
      )

      const memberCounts = await Promise.all(
        groupIds.map((id) =>
          listAll((opts) =>
            amplifyClient.models.GroupMember.list({
              ...opts,
              filter: { groupId: { eq: id } },
            } as never),
          ),
        ),
      )

      const groupsWithMembership: Array<GroupWithMembership> = []

      const typedMemberships = memberships as any[]

      for (let i = 0; i < typedMemberships.length; i++) {
        const membership = typedMemberships[i]
        const groupResult = groupResults[i]

        if (groupResult.data) {
          groupsWithMembership.push({
            ...groupResult.data,
            membership,
            memberCount: memberCounts[i].length,
          })
        }
      }

      const joinedGroups = groupsWithMembership.filter(
        (g) => g.membership.role === 'member',
      )
      const adminGroups = groupsWithMembership.filter(
        (g) => g.membership.role === 'admin',
      )

      return {
        joinedGroups,
        adminGroups,
        allGroups: groupsWithMembership,
      }
    },
    enabled: enabled && !!context.userId,
    staleTime: 60 * 1000,
  })
}

export type { GroupWithMembership }
