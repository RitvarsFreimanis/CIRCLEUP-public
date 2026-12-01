import { createFileRoute } from '@tanstack/react-router'
import { generateHTML } from '@tiptap/html'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'
import type { JSONContent } from '@tiptap/react'

import type { ArticleGuidance } from '@/types/content'
import { ChallengeContinueButton as Button } from '@/components/organisms/ChallengeFlowContext'
import { Text } from '@/components/atoms/Text'
import { FishingHook } from '@/components/organisms/FishingHook'
import { Header } from '@/components/organisms/Header'
import { StageContent } from '@/components/organisms/StageContent'
import { useNodeContent } from '@/hooks/useNodeContent'
import { useSecureChallengeProgression } from '@/hooks/useChallengeProgress'
import { useFreshTiptapContent } from '@/hooks/useFreshTiptapContent'
import { tiptapExtensions } from '@/utils/tiptapConfig'
import { safeJsonParse } from '@/utils/utils'

export const Route = createFileRoute('/_authed/challenges/$id/nodes/article')({
  component: RouteComponent,
})

function parseGuidance(raw: unknown): {
  isLegacy: boolean
  legacy?: { h1?: string; p?: string }
  legacyPosition?: string
  newFormat?: ArticleGuidance
} {
  const parsed = safeJsonParse<Record<string, any>>(raw, {})
  if (!parsed || Object.keys(parsed).length === 0) {
    return { isLegacy: false }
  }
  if (parsed.top || parsed.bottom) {
    return { isLegacy: false, newFormat: parsed as ArticleGuidance }
  }
  if (parsed.h1 || parsed.p) {
    return { isLegacy: true, legacy: { h1: parsed.h1, p: parsed.p } }
  }
  return { isLegacy: false }
}

function RouteComponent() {
  const { t } = useTranslation('challenges')
  const { id } = Route.useParams()
  const { currentNode, country, canGoBack, userChallengeData } =
    useChallengeRouteData()

  const { progressChallengeAsync, isLoading } = useSecureChallengeProgression({
    challengeId: id,
  })

  const { data, loadingElement, errorElement } = useNodeContent({
    currentNode,
    expectedType: 'article',
    country,
  })

  const freshContent = useFreshTiptapContent(data?.content ?? null)

  const guidanceInfo = parseGuidance(currentNode.guidance)
  const topContent = guidanceInfo.newFormat?.top?.content ?? null
  const bottomContent = guidanceInfo.newFormat?.bottom?.content ?? null
  const freshTopGuidance = useFreshTiptapContent(topContent)
  const freshBottomGuidance = useFreshTiptapContent(bottomContent)

  if (loadingElement) return loadingElement
  if (errorElement) return errorElement

  const nodeContent = {
    ...data,
    content: freshContent ?? data?.content,
  }

  const currentStage = userChallengeData?.stage ?? 0
  const contentCode = currentNode?.contentCode ?? ''

  const headerTitle = (() => {
    if (contentCode === 'A000Q') return t('HeaderTitleQuiz')

    if (currentStage <= 1) return t('headerTitleStage1')
    if (currentStage === 2) return t('headerTitleStage2')
    if (currentStage >= 3) return t('headerTitleStage3')

    return nodeContent.headerTitle || ''
  })()

  const hasChoices = currentNode.transitions.some(
    (t) => t.condition.type === 'equal',
  )

  const handleContinue = async (choice?: string) => {
    try {
      await progressChallengeAsync({
        actionType: 'CONTINUE',
        actionData: choice ? { choice } : undefined,
      })
    } catch (error) {
      toast.error(t('failedContinue'))
      console.error('Continue error:', error)
    }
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

  const hasBottomGuidance =
    guidanceInfo.newFormat?.bottom?.content ||
    (guidanceInfo.isLegacy &&
      (currentNode.guidancePosition || 'start') === 'end')

  const renderButtons = () => {
    if (hasChoices) {
      return (
        <div className="flex w-full flex-col gap-3 md:w-80">
          {currentNode.transitions
            .filter((t) => t.condition.type === 'equal')
            .map((transition, index) => (
              <Button
                key={index}
                onClick={() => handleContinue(transition.label || '')}
                disabled={isLoading}
                variant={index === 0 ? 'primary' : 'secondary'}
                className="whitespace-normal"
              >
                {transition.label || `Option ${index + 1}`}
              </Button>
            ))}
        </div>
      )
    }

    return (
      <Button
        onClick={() => handleContinue()}
        disabled={isLoading}
        className="w-full md:w-80"
      >
        {nodeContent.footerButton || t('continue')}
      </Button>
    )
  }

  const renderGuidancePanel = (
    content: JSONContent | string | null | undefined,
    includeButtons?: boolean,
  ) => {
    if (!content || typeof content === 'string') return null
    return (
      <div className="my-8 shadow-5 rounded-2xl w-full flex flex-col items-center gap-4 py-8 px-16">
        <div
          className="tiptap-content"
          dangerouslySetInnerHTML={{
            __html: generateHTML(content, tiptapExtensions),
          }}
        />
        {includeButtons && renderButtons()}
      </div>
    )
  }

  const renderGuidance = (position: 'top' | 'bottom') => {
    if (guidanceInfo.isLegacy) {
      const legacyPos = currentNode.guidancePosition || 'start'
      const showHere =
        (position === 'top' && legacyPos === 'start') ||
        (position === 'bottom' && legacyPos === 'end')
      if (!showHere || !guidanceInfo.legacy) return null
      return (
        <div className="my-8 shadow-5 rounded-2xl w-full flex flex-col items-center gap-4 py-8 px-16">
          {guidanceInfo.legacy.h1 && (
            <Text variant="h2" className="text-black!">
              {guidanceInfo.legacy.h1}
            </Text>
          )}
          {guidanceInfo.legacy.p && (
            <Text className="text-black!">{guidanceInfo.legacy.p}</Text>
          )}
          {position === 'bottom' && renderButtons()}
        </div>
      )
    }

    if (!guidanceInfo.newFormat) return null

    if (position === 'top') {
      return renderGuidancePanel(freshTopGuidance ?? topContent)
    }

    return renderGuidancePanel(freshBottomGuidance ?? bottomContent, true)
  }

  return (
    <StageContent>
      <Header
        title={headerTitle}
        className="border-0 min-h-0! py-4"
        arrowPositon={canGoBack ? 'left' : undefined}
        onArrowClick={handleBack}
      ></Header>

      <StageContent.Content className="pt-4 md:pt-8">
        {renderGuidance('top')}

        <div
          className="tiptap-content"
          dangerouslySetInnerHTML={{
            __html: generateHTML((nodeContent.content ?? { type: 'doc', content: [] }) as any, tiptapExtensions),
          }}
        />

        {renderGuidance('bottom')}

        <FishingHook />
      </StageContent.Content>

      <StageContent.Footer className="max-md:mb-8">
        {!hasBottomGuidance && renderButtons()}
      </StageContent.Footer>
    </StageContent>
  )
}