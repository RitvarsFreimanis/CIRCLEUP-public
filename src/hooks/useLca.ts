import { linkedSavings } from './useHabitSavings'
import { useQuery } from '@tanstack/react-query'
import type { Schema } from 'amplify/data/resource'
import type { ContentBlock } from '@/types/content'
import { amplifyClient } from '@/utils/amplifyClient'
import { AMPLIFY_LIST_LIMIT } from '@/constants/amplify'
import { safeJsonParse } from '@/utils/utils'
import { getUrl } from 'aws-amplify/storage'

interface LCAEntry {
  id: string
  category: string
  waste_type: string
  options: {
    [groupName: string]: string
  }
  amount: number
  co2: number
  domain?: string
  sourceRequestId?: string
  sourceCheckInId?: string
}

interface LcaCategory {
  category: string
  challengeCount: number
}

interface LcaChallenge {
  challengeId: string
  challengeTitle: string
  category: string
  entryCount: number
}

interface LcaEntriesResult {
  challenge: Schema['Challenge']['type']
  reports: Awaited<ReturnType<typeof linkedSavings>>
  entries: Array<LCAEntry>
  lcaContent: ContentBlock | null
}

async function resolveTiptapImageUrls(value: unknown): Promise<unknown> {
  const doc = typeof value === 'string' ? safeJsonParse(value, null) : value

  if (!doc || typeof doc !== 'object') return value

  async function walk(node: any): Promise<any> {
    if (!node || typeof node !== 'object') return node

    if (Array.isArray(node)) {
      return Promise.all(node.map(walk))
    }

    if (node.type === 'image' && node.attrs) {
      const storedPath = node.attrs.title || node.attrs.s3Key || node.attrs.path

      if (storedPath) {
        try {
          const result = await getUrl({
            path: storedPath,
          })

          return {
            ...node,
            attrs: {
              ...node.attrs,
              src: result.url.toString(),
            },
          }
        } catch (error) {
          console.error('Failed to resolve LCA image URL', {
            storedPath,
            error,
          })

          return node
        }
      }
    }

    if (Array.isArray(node.content)) {
      return {
        ...node,
        content: await Promise.all(node.content.map(walk)),
      }
    }

    return node
  }

  return walk(doc)
}

export function useLcaCategories(userId: string, enabled = true) {
  return useQuery<Array<LcaCategory>>({
    queryKey: ['lcaCategories', userId],
    queryFn: async () => {
      const { data: userChallengeDataList, errors } =
        await amplifyClient.models.UserChallengeData.list({
          filter: {
            userId: { eq: userId },
          },
          limit: AMPLIFY_LIST_LIMIT,
        })

      if (errors || !userChallengeDataList) {
        throw new Error(errors?.[0].message || 'Failed to fetch LCA categories')
      }

      const challengesByCategory = new Map<string, Set<string>>()

      for (const userChallengeData of userChallengeDataList) {
        const shared = await linkedSavings(
          userId,
          userChallengeData.challengeId,
        )
        const lcaResponses = [
          ...safeJsonParse<any[]>(userChallengeData.lcaResponses, []),
          ...shared.flatMap((report) => report.entries),
        ]

        if (!Array.isArray(lcaResponses) || lcaResponses.length === 0) {
          continue
        }

        const challengeResult = await userChallengeData.challenge()

        if (challengeResult.data) {
          for (const category of new Set(
            lcaResponses.map(
              (entry) => entry.domain || challengeResult.data.category,
            ),
          )) {
            if (!challengesByCategory.has(category))
              challengesByCategory.set(category, new Set())
            challengesByCategory
              .get(category)!
              .add(userChallengeData.challengeId)
          }
        }
      }

      const categories: Array<LcaCategory> = Array.from(
        challengesByCategory.entries(),
      ).map(([category, challengeIds]) => ({
        category,
        challengeCount: challengeIds.size,
      }))

      categories.sort((a, b) => a.category.localeCompare(b.category))

      return categories
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  })
}

export function useLcaChallengesByCategory(
  userId: string,
  category: string,
  enabled = true,
) {
  return useQuery<Array<LcaChallenge>>({
    queryKey: ['lcaChallengesByCategory', userId, category],
    queryFn: async () => {
      const { data: userChallengeDataList, errors } =
        await amplifyClient.models.UserChallengeData.list({
          filter: {
            userId: { eq: userId },
          },
          limit: AMPLIFY_LIST_LIMIT,
        })

      if (errors || !userChallengeDataList) {
        throw new Error(errors?.[0].message || 'Failed to fetch LCA challenges')
      }

      const challenges: Array<LcaChallenge> = []

      for (const userChallengeData of userChallengeDataList) {
        const shared = await linkedSavings(
          userId,
          userChallengeData.challengeId,
        )
        const lcaResponses = [
          ...safeJsonParse<any[]>(userChallengeData.lcaResponses, []),
          ...shared.flatMap((report) => report.entries),
        ]

        if (!Array.isArray(lcaResponses) || lcaResponses.length === 0) {
          continue
        }

        const challengeResult = await userChallengeData.challenge()

        if (challengeResult.data) {
          const matching = lcaResponses.filter(
            (entry) =>
              (entry.domain || challengeResult.data.category) === category,
          )
          if (matching.length)
            challenges.push({
              challengeId: userChallengeData.challengeId,
              challengeTitle: challengeResult.data.title,
              category,
              entryCount: matching.length,
            })
        }
      }

      challenges.sort((a, b) =>
        a.challengeTitle.localeCompare(b.challengeTitle),
      )

      return challenges
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  })
}

export function useLcaEntriesByChallenge(
  userId: string,
  challengeId: string,
  country: string,
  enabled = true,
) {
  return useQuery<LcaEntriesResult>({
    queryKey: ['lcaEntriesByChallenge', userId, challengeId, country],
    queryFn: async () => {
      const { data: userChallengeData, errors: userChallengeErrors } =
        await amplifyClient.models.UserChallengeData.get({
          userId,
          challengeId,
        })

      if (userChallengeErrors || !userChallengeData) {
        throw new Error(
          userChallengeErrors?.[0].message ||
            'Failed to fetch user challenge data',
        )
      }

      const parsedLcaResponses = safeJsonParse(
        userChallengeData.lcaResponses,
        [],
      )

      const lcaResponses: Array<LCAEntry> = Array.isArray(parsedLcaResponses)
        ? parsedLcaResponses
        : []

      const challengeResult = await userChallengeData.challenge()

      if (!challengeResult.data) {
        throw new Error('Challenge not found')
      }

      const challenge = challengeResult.data

      const { data: lcaContentList } =
        await amplifyClient.models.ContentLca.list({
          filter: {
            domain: { eq: challenge.category },
            country: { eq: country },
          },
          limit: AMPLIFY_LIST_LIMIT,
        })

      let lcaContent: ContentBlock | null = null

      if (lcaContentList && lcaContentList.length > 0) {
        const lcaData = lcaContentList[0]

        lcaContent = {
          id: lcaData.id,
          country: lcaData.country,
          code: lcaData.code,
          block_data: {
            type: 'lca' as const,
            data: await processContentItem('lca', lcaData),
          },
        } as ContentBlock
      }

      const reports = await linkedSavings(userId, challengeId)
      return {
        challenge,
        reports,
        entries: [
          ...lcaResponses.map((entry) => ({
            ...entry,
            domain: entry.domain || challenge.category,
          })),
          ...reports.flatMap((report) =>
            report.entries.map((entry) => ({
              ...entry,
              id: `${report.id}:${entry.id}`,
              sourceCheckInId: report.id,
            })),
          ),
        ],
        lcaContent,
      }
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  })
}

async function processContentItem(type: 'lca', item: any) {
  const processed = { ...item }

  if (type === 'lca') {
    if (item.categoryOptions) {
      processed.categoryOptions = safeJsonParse(item.categoryOptions, [])
    }

    if (item.products) {
      processed.products = safeJsonParse(item.products, [])
    }

    if (item.description) {
      processed.description = await resolveTiptapImageUrls(item.description)
    }
    if (item.description2) {
      processed.description2 = await resolveTiptapImageUrls(item.description2)
    }
  }

  return processed
}
