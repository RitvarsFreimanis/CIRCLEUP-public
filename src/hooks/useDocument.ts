import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { amplifyClient } from '@/utils/amplifyClient'
import { listAll, throwIfErrors } from '@/utils/amplifyUtils'
import { safeJsonParse } from '@/utils/utils'

type DocumentType =
  | 'smartbin-instructions'
  | 'terms-and-conditions'
  | 'privacy-policy'
  | 'faq'
  | 'about'
  | 'ile-page-intro'

export function useDocument(
  type: DocumentType,
  country: string,
  authMode?: 'userPool' | 'identityPool',
) {
  return useQuery({
    queryKey: ['document', type, country],
    queryFn: async () => {
      const result = await amplifyClient.models.Document.get(
        { type, country },
        ...(authMode ? [{ authMode }] : []),
      )
      throwIfErrors(result.errors)
      return result.data
        ? {
            ...result.data,
            content: safeJsonParse(result.data.content, result.data.content),
          }
        : result.data
    },
    enabled: !!country && !!type,
  })
}

export function useAllDocuments(type?: DocumentType) {
  return useQuery({
    queryKey: type ? ['documents', type] : ['documents-all'],
    queryFn: async () => {
      return await listAll(amplifyClient.models.Document.list, {
        ...(type && { filter: { type: { eq: type } } }),
      })
    },
  })
}

export function useCreateDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: {
      type: DocumentType
      country: string
      content?: Record<string, unknown> | string | null
    }) => {
      const result = await amplifyClient.models.Document.create({
        ...data,
        content: data.content != null && typeof data.content === 'object'
          ? JSON.stringify(data.content)
          : data.content,
      })
      throwIfErrors(result.errors)
      if (!result.data) throw new Error('The document was not created')
      return result.data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['document', variables.type, variables.country],
      })
      queryClient.invalidateQueries({
        queryKey: ['documents', variables.type],
      })
      queryClient.invalidateQueries({
        queryKey: ['documents-all'],
      })
    },
  })
}

export function useUpdateDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: {
      type: DocumentType
      country: string
      content?: Record<string, unknown> | string | null
    }) => {
      const result = await amplifyClient.models.Document.update({
        ...data,
        content: data.content != null && typeof data.content === 'object'
          ? JSON.stringify(data.content)
          : data.content,
      })
      throwIfErrors(result.errors)
      if (!result.data) throw new Error('The document was not saved')
      return result.data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['document', variables.type, variables.country],
      })
      queryClient.invalidateQueries({
        queryKey: ['documents', variables.type],
      })
      queryClient.invalidateQueries({
        queryKey: ['documents-all'],
      })
    },
  })
}

export function useDeleteDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: { type: DocumentType; country: string }) => {
      const result = await amplifyClient.models.Document.delete(data)
      throwIfErrors(result.errors)
      return result.data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['documents', variables.type],
      })
      queryClient.invalidateQueries({
        queryKey: ['documents-all'],
      })
    },
  })
}

export type { DocumentType }
