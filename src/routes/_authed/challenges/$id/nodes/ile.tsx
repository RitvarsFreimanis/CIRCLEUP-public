import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'

import { ChallengeContinueButton as Button } from '@/components/organisms/ChallengeFlowContext'
import { Text } from '@/components/atoms/Text'
import { Header } from '@/components/organisms/Header'
import { StageContent } from '@/components/organisms/StageContent'
import { FullscreenIleDialog } from '@/components/organisms/FullscreenIleDialog'
import { useImages } from '@/hooks/useImages'
import { useNodeContent } from '@/hooks/useNodeContent'
import { useSecureChallengeProgression } from '@/hooks/useChallengeProgress'
import { getAnalytics, logEvent } from 'firebase/analytics'

export const Route = createFileRoute('/_authed/challenges/$id/nodes/ile')({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['challenges', 'resources'])
  const { id } = Route.useParams()
  const { currentNode, country, canGoBack } = useChallengeRouteData()
  const [ileOpen, setIleOpen] = useState(false)

  const { progressChallengeAsync, isLoading } = useSecureChallengeProgression({
    challengeId: id,
  })

  const { data, loadingElement, errorElement } = useNodeContent({
    currentNode,
    expectedType: 'ile',
    country,
  })

  const ileData = data as any

  const previewFileName = ileData?.previewImagePath
    ? ileData.previewImagePath.replace('content/other/', '')
    : null
  const { data: previewImages } = useImages({
    params: {
      resourceType: 'content',
      resourceId: 'other',
      fileName: previewFileName || '',
    },
    enabled: !!previewFileName,
  })

  if (loadingElement) return loadingElement
  if (errorElement) return errorElement

  const previewUrl = previewImages?.[0]?.signedUrl

  const handleContinue = async () => {
    try {
      await progressChallengeAsync({
        actionType: 'CONTINUE',
        actionData: undefined,
      })
    } catch (error) {
      toast.error(t('failedContinue'))
      console.error('Continue error:', error)
    }
  }

  const handleOpenIle = () => {
    setIleOpen(true)
    try { logEvent(getAnalytics(), 'challenge_ile_open', { source: 'challenge' }) }
    catch (error) { console.debug('ILE analytics unavailable:', error) }
  }

  const handleBack = async () => {
    if (currentNode.previousNodeId) {
      try {
        await progressChallengeAsync({
          actionType: 'GO_BACK',
          actionData: undefined,
        })
      } catch (error) {
        toast.error(t('failedGoBack'))
        console.error('Back error:', error)
      }
    }
  }

  return (
    <StageContent>
      <Header
        title={t('resources:ileFullName')}
        className="border-0 min-h-0! py-4"
        arrowPositon={canGoBack ? 'left' : undefined}
        onArrowClick={handleBack}
      />

      <StageContent.Content className="items-center justify-center px-4">
        <div className="w-full max-w-md mb-5">


          <Text variant="body" className="text-gray-600">
            {t('resources:ileDescription')}
          </Text>
        </div>
        <button
          onClick={handleOpenIle}
          className="
            w-full max-w-md cursor-pointer
            rounded-2xl border border-border bg-white
            shadow-sm hover:shadow-md transition-all duration-200
            overflow-hidden text-left
          "
        >
          <div className="h-52 bg-gray-100 overflow-hidden">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={data.headerTitle || t('HeaderTitleILE')}
                className="w-full h-full object-contain"
              />
            ) : (
              <iframe
                src={data.iframeUrl}
                className="w-full h-full pointer-events-none"
                title={data.headerTitle || t('HeaderTitleILE')}
              />
            )}
          </div>

          <div className="p-4">
            <Text variant="h4" className="text-black! mb-2">
              {data.headerTitle || t('HeaderTitleILE')}
            </Text>

            <Text variant="secondary-small" className="text-gray-500">
              {t('resources:openSimulation')}
            </Text>
          </div>
        </button>
      </StageContent.Content>

      <StageContent.Footer>
        <Button
          onClick={handleContinue}
          disabled={isLoading}
          className="w-full md:w-80"
        >
          {data.footerButton || t('continue')}
        </Button>
      </StageContent.Footer>

      <FullscreenIleDialog open={ileOpen} onOpenChange={setIleOpen}
        title={data.headerTitle || t('HeaderTitleILE')} url={data.iframeUrl} />
    </StageContent>
  )
}
