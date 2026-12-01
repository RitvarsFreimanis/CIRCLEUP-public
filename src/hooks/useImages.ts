import { useQueries } from '@tanstack/react-query'
import { getUrl } from 'aws-amplify/storage'

interface UseImagesParams {
  resourceType: 'story' | 'userdata' | 'content' | 'group'
  resourceId: string
  fileName?: string
  fileNames?: Array<string>
}

interface UseImagesOptions {
  enabled?: boolean
  params?: UseImagesParams
}

export function useImages({ enabled = true, params }: UseImagesOptions = {}) {
  const fileNames =
    params?.fileNames ?? (params?.fileName ? [params.fileName] : [])

  const queries =
    fileNames.length > 0
      ? fileNames.map((fileName) => ({
          queryKey: [
            'image',
            params?.resourceType,
            params?.resourceId,
            fileName,
          ],
          queryFn: async () => {
            let path: string

            if (params?.resourceType === 'story') {
              path = `stories/${params.resourceId}/${fileName}`
            } else if (params?.resourceType === 'content') {
              path = `content/${params.resourceId}/${fileName}`
            } else if (params?.resourceType === 'group') {
              path = `groups/${params.resourceId}/${fileName}`
            } else {
              path = fileName.includes('/')
                ? fileName
                : `userdata/${params?.resourceId}/${fileName}`
            }

            const result = await getUrl({ path })
            return { signedUrl: result.url.toString() }
          },
          enabled,
          staleTime: 60 * 1000,
        }))
      : []

  const imageQueries = useQueries({ queries })

  const data = imageQueries.flatMap((q) => (q.data ? [q.data] : []))
  const isLoading = imageQueries.some((q) => q.isLoading)
  const error = imageQueries.some((q) => q.error)

  return {
    data: data.length > 0 ? data : undefined,
    isLoading,
    error,
  }
}
