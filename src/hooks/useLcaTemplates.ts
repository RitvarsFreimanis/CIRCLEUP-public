import { useQuery } from '@tanstack/react-query'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import { safeJsonParse } from '@/utils/utils'

export function useLcaTemplates(country: string) {
  return useQuery({
    queryKey: ['lca-templates', country],
    enabled: !!country,
    queryFn: async () =>
      (
        await listAll<any>(amplifyClient.models.ContentLca.list, {
          filter: { country: { eq: country } },
          limit: 100,
        })
      ).map((item) => ({
        ...item,
        products: safeJsonParse(item.products, []),
        categoryOptions: safeJsonParse(item.categoryOptions, []),
      })),
    staleTime: 60_000,
  })
}
