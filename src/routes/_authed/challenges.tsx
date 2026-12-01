import { createFileRoute } from '@tanstack/react-router'
import type { ChallengeDomain } from '@/utils/challengeDomain'

const domains: ChallengeDomain[] = [
  'all',
  'Food',
  'Packaging',
  'Textile',
  'Electronics',
]

export const Route = createFileRoute('/_authed/challenges')({
  validateSearch: (search: Record<string, unknown>): { category?: ChallengeDomain } => {
    const category =
      typeof search.category === 'string'
        ? search.category.toLowerCase()
        : undefined

    return {
      category: domains.find((domain) => domain.toLowerCase() === category),
    }
  },
})
