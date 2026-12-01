import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'

import { amplifyClient } from '@/utils/amplifyClient'
import { throwIfErrors } from '@/utils/amplifyUtils'
import { AMPLIFY_LIST_LIMIT } from '@/constants/amplify'
import { useAppContext } from '@/hooks/useAppContext'

type Note = Schema['Note']['type']

interface UseNotesOptions {
  noteId?: string
  enabled?: boolean
}

export function useNotes({ noteId, enabled = true }: UseNotesOptions = {}) {
  const context = useAppContext()
  const queryClient = useQueryClient()

  const notesQuery = useQuery({
    queryKey: noteId ? ['notes', noteId] : ['notes', context.userId],
    queryFn: async () => {
      if (noteId) {
        const { data, errors } = await amplifyClient.models.Note.get({
          id: noteId,
        })

        throwIfErrors(errors)

        return data ? [data] : []
      } else {
        const { data, errors } = await amplifyClient.models.Note.list({
          filter: {
            ownerId: { eq: context.userId },
          },
          limit: AMPLIFY_LIST_LIMIT,
        })

        throwIfErrors(errors)

        return data.sort(
          (a, b) =>
            new Date(b.updatedAt || b.createdAt || 0).getTime() -
            new Date(a.updatedAt || a.createdAt || 0).getTime(),
        )
      }
    },
    enabled: enabled && !!context.userId,
    staleTime: 60 * 1000,
  })

  const createNoteMutation = useMutation<
    Note,
    Error,
    { title: string; content: string }
  >({
    mutationFn: async ({ title, content }) => {
      const now = new Date().toISOString()

      const { data, errors } = await amplifyClient.models.Note.create({
        ownerId: context.userId,
        title,
        content,
        createdAt: now,
        updatedAt: now,
      })

      throwIfErrors(errors)

      if (!data) {
        throw new Error('Failed to create note')
      }

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] })
      toast.success('Note created successfully')
    },
    onError: (error) => {
      toast.error('Failed to create note', { description: String(error) })
      console.error(error)
    },
  })

  const updateNoteMutation = useMutation<
    Note,
    Error,
    { id: string; title?: string; content?: string }
  >({
    mutationFn: async ({ id, title, content }) => {
      const updateData: {
        id: string
        updatedAt: string
        title?: string
        content?: string
      } = {
        id,
        updatedAt: new Date().toISOString(),
      }

      if (title !== undefined) {
        updateData.title = title
      }

      if (content !== undefined) {
        updateData.content = content
      }

      const { data, errors } =
        await amplifyClient.models.Note.update(updateData)

      throwIfErrors(errors)

      if (!data) {
        throw new Error('Failed to update note')
      }

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] })
      toast.success('Note updated successfully')
    },
    onError: (error) => {
      toast.error('Failed to update note', { description: String(error) })
      console.error(error)
    },
  })

  const deleteNoteMutation = useMutation<void, Error, string>({
    mutationFn: async (id) => {
      const { errors } = await amplifyClient.models.Note.delete({
        id,
      })

      throwIfErrors(errors)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] })
      toast.success('Note deleted successfully')
    },
    onError: (error) => {
      toast.error('Failed to delete note', { description: String(error) })
      console.error(error)
    },
  })

  return {
    data: notesQuery.data,
    isLoading: notesQuery.isLoading,
    error: notesQuery.error,

    createNote: createNoteMutation.mutate,
    createNoteAsync: createNoteMutation.mutateAsync,
    isCreating: createNoteMutation.isPending,

    updateNote: updateNoteMutation.mutate,
    updateNoteAsync: updateNoteMutation.mutateAsync,
    isUpdating: updateNoteMutation.isPending,

    deleteNote: deleteNoteMutation.mutate,
    deleteNoteAsync: deleteNoteMutation.mutateAsync,
    isDeleting: deleteNoteMutation.isPending,
  }
}
