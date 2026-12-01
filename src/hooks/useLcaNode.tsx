import { useQuery } from '@tanstack/react-query'

import { useLcaContentByCategory } from './useContent'
import type { Schema } from 'amplify/data/resource'
import type { ContentLca } from '@/types/content'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { Header } from '@/components/organisms/Header'
import { StageContent } from '@/components/organisms/StageContent'
import { amplifyClient } from '@/utils/amplifyClient'

interface UseLcaNodeProps {
  currentNode: Schema['ChallengeNode']['type']
  userChallengeData: Schema['UserChallengeData']['type']
  country: string
}

type UseLcaNodeReturn =
  | {
      data: ContentLca
      lcaContext: 'task' | 'completion'
      loadingElement: null
      errorElement: null
    }
  | {
      data: null
      lcaContext: null
      loadingElement: React.ReactElement
      errorElement: null
    }
  | {
      data: null
      lcaContext: null
      loadingElement: null
      errorElement: React.ReactElement
    }

/**
 * Hook to handle LCA content loading by challenge category
 */
export function useLcaNode({
  currentNode,
  userChallengeData,
  country,
}: UseLcaNodeProps): UseLcaNodeReturn {
  const lcaContext = userChallengeData.pendingLcaContext || 'task'

  // Fetch challenge data to get category
  const challengeQuery = useQuery({
    queryKey: ['challenge', userChallengeData.challengeId],
    queryFn: async () => {
      const { data, errors } = await amplifyClient.models.Challenge.get({
        id: userChallengeData.challengeId,
      })

      if (errors || !data) {
        throw new Error('Challenge not found')
      }

      return data
    },
    staleTime: 60 * 1000,
  })

  // Fetch LCA by category
  const lcaQuery = useLcaContentByCategory({
    enabled: !!challengeQuery.data,
    category: challengeQuery.data?.category || '',
    country,
  })

  const isLoading = challengeQuery.isLoading || lcaQuery.isLoading
  const error = challengeQuery.error || lcaQuery.error
  const data = lcaQuery.data

  if (isLoading) {
    return {
      data: null,
      lcaContext: null,
      loadingElement: (
        <div className="flex justify-center pt-12">
          <LoadingSpinner />
        </div>
      ),
      errorElement: null,
    }
  }

  if (error || !data) {
    return {
      data: null,
      lcaContext: null,
      loadingElement: null,
      errorElement: (
        <div className="flex flex-col items-center pt-12">
          <Text variant="h3" className="text-black!">
            LCA content not found for this challenge category
          </Text>
          <Text>category: {challengeQuery.data?.category}</Text>

          <Text>country: {country}</Text>
        </div>
      ),
    }
  }

  return {
    data: data.block_data.data as ContentLca,
    lcaContext: lcaContext,
    loadingElement: null,
    errorElement: null,
  }
}
