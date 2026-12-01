import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { uploadData } from 'aws-amplify/storage'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'

import { AMPLIFY_LIST_LIMIT } from '@/constants/amplify'
import { amplifyClient } from '@/utils/amplifyClient'
import { buildEqFilter, throwIfErrors } from '@/utils/amplifyUtils'

type UserProfile = Schema['UserProfile']['type']
type UpdateUserProfileInput = Schema['UserProfile']['updateType']

interface UseUserProfileParams extends Omit<UpdateUserProfileInput, 'id'> {
  id?: string
}

interface UseUserProfileOptions {
  enabled?: boolean
  filter?: UseUserProfileParams
}

export function useUserProfile({
  enabled = true,
  filter,
}: UseUserProfileOptions = {}) {
  const queryClient = useQueryClient()

  const userQuery = useQuery({
    queryKey: ['userProfile', filter],
    queryFn: async () => {
      const result = await amplifyClient.models.UserProfile.list({
        filter: buildEqFilter(filter),
        limit: AMPLIFY_LIST_LIMIT,
      })

      throwIfErrors(result.errors)

      return result.data
    },
    enabled,
    staleTime: 60 * 1000,
  })

  const updateUserProfileMutation = useMutation<
    void,
    Error,
    Partial<UpdateUserProfileInput> & { imageFile?: File },
    { previousData: UserProfile | Array<UserProfile> | undefined }
  >({
    mutationFn: async ({ imageFile, ...userData }) => {
      if (!userData.id) {
        throw new Error('User id not provided')
      }

      if (userData.name) {
        const { data: existingUsers } =
          await amplifyClient.models.UserProfile.list({
            filter: { name: { eq: userData.name } },
            limit: AMPLIFY_LIST_LIMIT,
          })

        const userWithSameName = existingUsers.find(
          (user) => user.id !== userData.id,
        )

        if (userWithSameName) {
          throw new Error('Username already taken')
        }
      }

      if (userData.projectId) {
        const { data: existingUsers } =
          await amplifyClient.models.UserProfile.list({
            filter: { projectId: { eq: userData.projectId } },
            limit: AMPLIFY_LIST_LIMIT,
          })

        const userWithSameProjectId = existingUsers.find(
          (user) => user.id !== userData.id,
        )

        if (userWithSameProjectId) {
          throw new Error('Project id already taken')
        }
      }

      const updateData: Partial<UpdateUserProfileInput> & { id: string } = {
        ...userData,
        id: userData.id,
        ...(userData.projectId !== undefined && {
          projectId: userData.projectId || null,
        }),
      }

      if (imageFile) {
        const extension = imageFile.name.split('.').pop() || 'jpg'
        const profilePictureName = `image${Math.floor(Math.random() * 10000)}.${extension}`

        await uploadData({
          path: `userdata/${userData.id}/${profilePictureName}`,
          data: imageFile,
        }).result

        updateData.profilePictureName = profilePictureName
      }

      const { errors } =
        await amplifyClient.models.UserProfile.update(updateData)

      throwIfErrors(errors)
    },
    onMutate: async (newData) => {
      await queryClient.cancelQueries({ queryKey: ['userProfile'] })

      const queryKey = filter?.id
        ? ['userProfile', { id: filter.id }]
        : ['userProfile']

      const previousData = queryClient.getQueryData<
        UserProfile | Array<UserProfile>
      >(queryKey)

      queryClient.setQueriesData<UserProfile | Array<UserProfile>>(
        { queryKey: ['userProfile'] },
        (old) => {
          if (!old) return old

          if (Array.isArray(old)) {
            return old.map((profile) =>
              profile.id === newData.id ? { ...profile, ...newData } : profile,
            )
          }

          return old.id === newData.id ? { ...old, ...newData } : old
        },
      )

      return { previousData }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['userProfile'] })
    },
    onError: (e, _newData, context) => {
      if (context?.previousData) {
        const queryKey = ['userProfile']

        queryClient.setQueryData(queryKey, context.previousData)
      }

      toast.error('Failed to update user profile', {
        description: String(e),
      })
    },
  })

  return {
    ...userQuery,

    updateUserProfile: updateUserProfileMutation.mutate,
    updateUserProfileAsync: updateUserProfileMutation.mutateAsync,
    isUpdating: updateUserProfileMutation.isPending,
    updateError: updateUserProfileMutation.error,
  }
}
