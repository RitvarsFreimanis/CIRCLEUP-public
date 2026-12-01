import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useContentByType } from './useContent'

import type { ContentMediaBlock, ContentMediaBlockType } from '@/types/content'
import type { Schema } from 'amplify/data/resource'
import { useReportDialog } from '@/components/organisms/ReportDialog'

import { Button } from '@/components/atoms/Button'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { Header } from '@/components/organisms/Header'
import { StageContent } from '@/components/organisms/StageContent'

interface UseNodeContentProps<T extends ContentMediaBlockType> {
  currentNode: Schema['ChallengeNode']['type']
  expectedType: T
  country: string
}

type UseNodeContentReturn<T extends ContentMediaBlockType> =
  | {
      data: Extract<ContentMediaBlock, { type: T }>['data']
      loadingElement: null
      errorElement: null
    }
  | {
      data: null
      loadingElement: React.ReactElement
      errorElement: null
    }
  | {
      data: null
      loadingElement: null
      errorElement: React.ReactElement
    }

/**
 * Custom hook to handle content loading and validation for challenge nodes
 * Centralizes the loading/error states and type checking logic
 */
export function useNodeContent<T extends ContentMediaBlockType>({
  currentNode,
  expectedType,
  country,
}: UseNodeContentProps<T>): UseNodeContentReturn<T> {
  const { t } = useTranslation('challenges')

  const contentQuery = useContentByType({
    type: expectedType,
    code: currentNode.contentCode,
    country,
  })
  const { open } = useReportDialog()

  const isLoading = contentQuery.isLoading
  const error = contentQuery.error
  const data = contentQuery.data

  if (isLoading) {
    return {
      data: null,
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
      loadingElement: null,
      errorElement: (
        <StageContent>
          <Header title={t('error')} className="border-x" sticky />
          <div className="flex flex-col items-center pt-12">
            <Text variant="h3" className="text-black!">
              {t('contentNotFound')}
            </Text>

            <Text variant="ui-label">{currentNode.contentCode}</Text>

            <Text variant="ui-label">{country}</Text>

            <Button
              onClick={open}
              className="w-full md:w-80 mt-8"
              variant="secondary"
            >
              {t('reportThisProblem')}
            </Button>
          </div>
        </StageContent>
      ),
    }
  }

  const { block_data } = data

  if (block_data.type !== expectedType) {
    console.error(
      `Expected content type "${expectedType}" but got "${block_data.type}"`,
    )
    toast.error(`Something went wrong with ${expectedType} node`)

    return {
      data: null,
      loadingElement: null,
      errorElement: (
        <StageContent>
          <Header title="Error" className="border-x" sticky />
          <div className="flex justify-center pt-12">
            <Text variant="h3" className="text-black!">
              Content type mismatch
            </Text>
          </div>
        </StageContent>
      ),
    }
  }

  return {
    data: block_data.data,
    loadingElement: null,
    errorElement: null,
  } as UseNodeContentReturn<T>
}
