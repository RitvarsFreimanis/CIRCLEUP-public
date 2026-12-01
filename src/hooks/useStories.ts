import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query'
import { uploadData } from 'aws-amplify/storage'
import { toast } from 'sonner'
import imageCompression from 'browser-image-compression'

import type { Schema } from 'amplify/data/resource'

import { amplifyClient } from '@/utils/amplifyClient'
import { buildEqFilter, listAll, throwIfErrors } from '@/utils/amplifyUtils'

type Story = Schema['Story']['type']
type CreateStoryInput = Schema['Story']['createType']
type UpdateStoryInput = Schema['Story']['updateType']

interface UseStoriesParams extends Omit<UpdateStoryInput, 'id'> {
  id?: string
  ids?: Array<string>
  groupIds?: Array<string>
}

interface UseStoriesOptions {
  enabled?: boolean
  filter?: UseStoriesParams
}

async function compressStoryImage(file: File): Promise<File> {
  // Do not try to compress non-image files
  if (!file.type.startsWith('image/')) return file

  try {
    const compressedBlob = await imageCompression(file, {
      maxSizeMB: 0.8,
      maxWidthOrHeight: 1600,
      useWebWorker: true,
      initialQuality: 0.8,
      fileType: file.type === 'image/png' ? 'image/jpeg' : file.type,
    })

    const originalNameWithoutExtension = file.name.replace(/\.[^/.]+$/, '')
    const extension =
      compressedBlob.type === 'image/jpeg'
        ? 'jpg'
        : compressedBlob.type.split('/')[1] || 'jpg'

    return new File(
      [compressedBlob],
      `${originalNameWithoutExtension}.${extension}`,
      {
        type: compressedBlob.type,
        lastModified: Date.now(),
      },
    )
  } catch (error) {
    console.warn('Image compression failed, uploading original file:', error)
    return file
  }
}

export function useStories({ enabled = true, filter }: UseStoriesOptions = {}) {
  const queryClient = useQueryClient()

  const queries =
    filter?.ids && filter.ids.length > 0
      ? filter.ids.map((id) => ({
        queryKey: ['stories', { id }],
        queryFn: async () => {
          const { data, errors } = await amplifyClient.models.Story.get({
            id,
          })

          throwIfErrors(errors)

          return data
        },
        enabled,
        staleTime: 60 * 1000,
      }))
      : filter?.groupIds && filter.groupIds.length > 0
        ? [
          {
            queryKey: ['stories', { groupIds: filter.groupIds }],
            queryFn: async () => {
              const storyGroupResults = await Promise.all(
                filter.groupIds!.map((groupId) =>
                  listAll((opts) =>
                    amplifyClient.models.StoryGroup.list({
                      ...opts,
                      filter: { groupId: { eq: groupId } },
                    } as never),
                  ),
                ),
              )

              const storyIds = new Set<string>()
              storyGroupResults.forEach((sgs) => {
                ; (sgs as any[]).forEach((sg) => storyIds.add(sg.storyId))
              })

              if (storyIds.size === 0) {
                return []
              }

              const storyResults = await Promise.all(
                Array.from(storyIds).map((id) =>
                  amplifyClient.models.Story.get({ id }),
                ),
              )

              return storyResults
                .filter((r) => !r.errors && r.data)
                .map((r) => r.data)
            },
            enabled,
            staleTime: 60 * 1000,
          },
        ]
        : [
          {
            queryKey: ['stories', filter],
            queryFn: async () => {
              const filterEntries = filter
                ? Object.fromEntries(
                  Object.entries(filter).filter(
                    ([key, value]) =>
                      value !== undefined &&
                      key !== 'ids' &&
                      key !== 'groupIds',
                  ),
                )
                : undefined

              return await listAll(amplifyClient.models.Story.list, {
                filter: buildEqFilter(
                  filterEntries as Record<string, unknown> | undefined,
                ),
              })
            },
            enabled,
            staleTime: 60 * 1000,
          },
        ]

  const storiesQuery = useQueries({ queries })

  const createStoryMutation = useMutation<
    Story,
    Error,
    Omit<CreateStoryInput, 'createdAt'> & {
      imageFiles?: Array<File>
      groupIds?: Array<string>
    }
  >({
    mutationFn: async ({ imageFiles = [], groupIds = [], ...storyInput }) => {
      const compressedImageFiles = await Promise.all(
        imageFiles.map((file) => compressStoryImage(file)),
      )

      const imageNames: Array<string> = []

      if (compressedImageFiles.length > 0) {
        for (const file of compressedImageFiles) {
          const ext = file.name.split('.').pop() || 'jpg'
          imageNames.push(`image_${crypto.randomUUID()}.${ext}`)
        }
      }

      const isGlobal = storyInput.isGlobal !== false

      const { data, errors } = await amplifyClient.models.Story.create({
        ...storyInput,
        imageNames: imageNames.length > 0 ? imageNames : undefined,
        isGlobal,
        createdAt: new Date().toISOString(),

        ...(imageNames.length > 0 && {
          imageModerationStatus: 'PENDING',



        }),
      })

      throwIfErrors(errors)

      if (!data) {
        throw new Error('Failed to create story')
      }

      if (groupIds.length > 0) {
        await Promise.all(
          groupIds.map((groupId) =>
            amplifyClient.models.StoryGroup.create({
              storyId: data.id,
              groupId,
            }),
          ),
        )
      }

      for (let i = 0; i < compressedImageFiles.length; i++) {
        await uploadData({
          path: `stories/${data.id}/${imageNames[i]}`,
          data: compressedImageFiles[i],
          options: { contentType: compressedImageFiles[i].type },
        }).result
      }

      if (imageNames.length > 0) {
        try {
          const result = await amplifyClient.mutations.moderateImage({
            resourceType: 'Story',
            resourceId: data.id,
          })

          console.log('moderateImage result:', result)
        } catch (e) {
          console.error('moderateImage failed:', e)
        }
      }



      await amplifyClient.mutations.awardBadges({
        userId: data.owner,
        context: 'story_created',
      })

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stories'] })
    },
    onError: (error) => {
      toast.error('Failed to publish story', { description: String(error) })
      console.error(error)
    },
  })

  const updateStoryMutation = useMutation<
    Story,
    Error,
    Partial<UpdateStoryInput> & {
      id: string
      imageFiles?: Array<File>
      existingImageNames?: Array<string>
    }
  >({
    mutationFn: async ({ imageFiles, existingImageNames, ...input }) => {
      const updatePayload: Partial<UpdateStoryInput> & { id: string } = {
        ...input,
      }

      const finalImageNames = [...(existingImageNames || [])]

      if (imageFiles && imageFiles.length > 0) {
        const compressedImageFiles = await Promise.all(
          imageFiles.map((file) => compressStoryImage(file)),
        )

        for (const file of compressedImageFiles) {
          const ext = file.name.split('.').pop() || 'jpg'
          const imageName = `image_${crypto.randomUUID()}.${ext}`

          finalImageNames.push(imageName)

          await uploadData({
            path: `stories/${input.id}/${imageName}`,
            data: file,
            options: {
              contentType: file.type,
            },
          }).result
        }
      }

      if (existingImageNames || (imageFiles && imageFiles.length > 0)) {
        updatePayload.imageNames =
          finalImageNames.length > 0 ? finalImageNames : []

        updatePayload.imageModerationStatus = 'PENDING'


      }

      const { data, errors } =
        await amplifyClient.models.Story.update(updatePayload)

      throwIfErrors(errors)

      if (!data) {
        throw new Error('Failed to update story')
      }
      if (updatePayload.imageModerationStatus === 'PENDING') {
        await amplifyClient.mutations.moderateImage({
          resourceType: 'Story',
          resourceId: input.id,
        })
      }

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stories'] })
    },
    onError: (error) => {
      toast.error('Failed to update story', { description: String(error) })
      console.error(error)
    },
  })

  const deleteStoryMutation = useMutation<Story, Error, { id: string }>({
    mutationFn: async ({ id }) => {
      const { data, errors } = await amplifyClient.models.Story.delete({
        id,
      })

      throwIfErrors(errors)

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stories'] })
    },
    onError: (error) => {
      toast.error('Failed to delete story', { description: String(error) })
      console.error(error)
    },
  })

  const updateBookmarkCountMutation = useMutation<
    { success: boolean; newCount?: number },
    Error,
    { storyId: string; action: 'bookmark' | 'unbookmark' }
  >({
    mutationFn: async ({ storyId, action }) => {
      const { data, errors } =
        await amplifyClient.mutations.updateBookmarkCount({ storyId, action })

      throwIfErrors(errors)

      if (!data?.success) {
        throw new Error(data?.error || 'Failed to update bookmark count')
      }

      return { success: data.success, newCount: data.newCount || 0 }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stories'] })
    },
    onError: (error) => {
      console.error('Failed to update bookmark count:', error)
    },
  })

  const data = storiesQuery
    .map((q) => q.data ?? [])
    .flat()
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
  const isLoading = storiesQuery.some((q) => q.isLoading)

  return {
    data,
    isLoading,

    createStory: createStoryMutation.mutate,
    createStoryAsync: createStoryMutation.mutateAsync,
    isCreating: createStoryMutation.isPending,
    createError: createStoryMutation.error,

    updateStory: updateStoryMutation.mutate,
    updateStoryAsync: updateStoryMutation.mutateAsync,
    isUpdating: updateStoryMutation.isPending,

    deleteStory: deleteStoryMutation.mutate,
    deleteStoryAsync: deleteStoryMutation.mutateAsync,
    isDeleting: deleteStoryMutation.isPending,

    updateBookmarkCount: updateBookmarkCountMutation.mutate,
    updateBookmarkCountAsync: updateBookmarkCountMutation.mutateAsync,
    isUpdatingBookmarkCount: updateBookmarkCountMutation.isPending,
  }
}
