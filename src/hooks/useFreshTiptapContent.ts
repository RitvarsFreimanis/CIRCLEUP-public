import { useQueries } from '@tanstack/react-query'
import { getUrl } from 'aws-amplify/storage'
import type { JSONContent } from '@tiptap/react'

function findMediaNodes(node: JSONContent): Array<JSONContent> {
  if (!node) return []
  const self =
    (node.type === 'image' || node.type === 'video') && node.attrs?.title
      ? [node]
      : []
  const children = Array.isArray(node.content)
    ? node.content.flatMap(findMediaNodes)
    : []
  return [...self, ...children]
}

function refreshNodes(
  node: JSONContent,
  urlMap: Record<string, string>,
): JSONContent {
  if (
    (node.type === 'image' || node.type === 'video') &&
    node.attrs?.title &&
    urlMap[node.attrs.title]
  ) {
    return { ...node, attrs: { ...node.attrs, src: urlMap[node.attrs.title] } }
  }
  if (node.content) {
    return {
      ...node,
      content: node.content.map((n) => refreshNodes(n, urlMap)),
    }
  }
  return node
}

export function useFreshTiptapContent(
  content: JSONContent | string | null | undefined,
): JSONContent | string | null | undefined {
  const mediaNodes =
    content && typeof content === 'object' ? findMediaNodes(content) : []

  const results = useQueries({
    queries: mediaNodes.map((node) => ({
      queryKey: ['tiptap-media', node.attrs!.title],
      queryFn: async () => {
        const result = await getUrl({ path: node.attrs!.title })
        return result.url.toString()
      },
      staleTime: 10 * 60 * 1000,
    })),
  })

  if (!content || typeof content !== 'object') return content

  const urlMap: Record<string, string> = {}
  mediaNodes.forEach((node, i) => {
    if (results[i]?.data) {
      urlMap[node.attrs!.title] = results[i].data!
    }
  })

  return refreshNodes(content, urlMap)
}
