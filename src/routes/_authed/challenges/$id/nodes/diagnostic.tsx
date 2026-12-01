import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { generateHTML } from '@tiptap/html'
import type { JSONContent } from '@tiptap/react'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'

import type { ContentDiagnosticQuestion } from '@/types/content'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { ClearBg } from '@/components/organisms/ClearBg'
import { GradientBg } from '@/components/organisms/GradientBg'
import { Header } from '@/components/organisms/Header'
import { QuizQuestion } from '@/components/organisms/QuizQuestion'
import { useNodeContent } from '@/hooks/useNodeContent'
import { useSecureChallengeProgression } from '@/hooks/useChallengeProgress'
import { safeJsonParse } from '@/utils/utils'
import { tiptapExtensions } from '@/utils/tiptapConfig'

export const Route = createFileRoute(
  '/_authed/challenges/$id/nodes/diagnostic',
)({
  component: RouteComponent,
})

const INFO_STEP_KEYS = [
  'diagnosticStep1',
  'diagnosticStep2',
  'diagnosticStep3',
  'diagnosticStep4',
  'diagnosticStep5',
] as const

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

function getRichTextHtml(value: unknown): string {
  if (!value || typeof value !== 'string') return ''

  const trimmed = value.trim()
  if (!trimmed) return ''

  if (trimmed.startsWith('<')) {
    return trimmed
  }

  const parsed = safeJsonParse<JSONContent | null>(trimmed, null)
  if (parsed && typeof parsed === 'object' && parsed.type) {
    try {
      return generateHTML(parsed, tiptapExtensions)
    } catch (error) {
      console.error('Failed to generate HTML from Tiptap JSON:', error)
    }
  }

  return trimmed
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('')
}

function RouteComponent() {
  const { t } = useTranslation('challenges')
  const { id } = Route.useParams()
  const { currentNode, country, canGoBack } = useChallengeRouteData()
  const [showInfo, setShowInfo] = useState(true)

  const { progressChallengeAsync, isLoading } = useSecureChallengeProgression({
    challengeId: id,
  })

  const { data, loadingElement, errorElement } = useNodeContent({
    currentNode,
    expectedType: 'stage_diagnostic',
    country,
  })

  if (loadingElement) return loadingElement
  if (errorElement) return errorElement

  const questions =
    safeJsonParse<Array<ContentDiagnosticQuestion>>(
      data.questions,
      [],
    ) ?? []

  const infoTitle = data.infoTitle || t('diagnosticTitle')
  const diagnosticDescription = t('diagnosticDescription')
  const infoSteps = data.infoSteps?.length
    ? data.infoSteps
    : INFO_STEP_KEYS.map((key) => t(key))
  const infoStartButtonText = data.infoStartButtonText || t('diagnosticStart')
  const infoTitleHtml = getRichTextHtml(infoTitle)
  const diagnosticDescriptionHtml = getRichTextHtml(diagnosticDescription)

  const totalQuestions = 1
  const currentQuestion = questions[0] ?? {
    question: '',
    answers: [],
  }

  const handleSelect = async (option: number) => {
    try {
      const selectedAnswer = currentQuestion.answers[option]

      await progressChallengeAsync({
        actionType: 'CONTINUE',
        actionData: {
          choice: selectedAnswer.value.toString(),
          diagnosticQuestion: currentQuestion.question,
          diagnosticAnswer: selectedAnswer.checkbox_text,
        },
      })
    } catch (error) {
      toast.error(t('failedToSubmitChoice'))
      console.error('Diagnostic choice error:', error)
    }
  }

  const handleInfoBack = async () => {
    if (currentNode.previousNodeId) {
      try {
        await progressChallengeAsync({
          actionType: 'GO_BACK',
          actionData: undefined,
        })
      } catch (error) {
        toast.error(t('failedToGoBack'))
        console.error('Back error:', error)
      }
    }
  }

  if (showInfo) {
    return (
      <div className="relative h-full flex-1 z-20">
        <ClearBg />
        <Header
          title={t('challenges')}
          arrowPositon={canGoBack ? 'left' : undefined}
          onArrowClick={handleInfoBack}
        />
        <div className="px-4 md:px-12 mt-10 md:mt-18 flex flex-col md:items-center">
          <div className="mb-6 md:mb-14 md:text-center">
            <div
              className="
      text-gray-800
      text-[18px] leading-[28px] md:text-[20px] md:leading-[32px]
      font-normal
      md:max-w-2xl mx-auto

      [&_p]:m-0
      [&_p+p]:mt-4

      [&_strong]:font-semibold
      [&_strong]:text-black

      [&_em]:italic
      [&_em]:text-gray-600

      [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:text-left
      [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:text-left
      [&_li+li]:mt-2
    "
              dangerouslySetInnerHTML={{ __html: infoTitleHtml }}
            />
          </div>

          <div className="w-full p-5 rounded-[10px] bg-white shadow-7 md:hidden">
            {infoSteps.map((step, i, arr) => (
              <div
                key={i}
                className="flex items-center mb-10 last:mb-0 relative"
              >
                <div className="relative mr-8">
                  <div
                    className={`w-4 h-4 rounded-full border-2 ${i === arr.length - 1 ? 'bg-primary border-primary ring-4 ring-primary/20' : 'border-primary bg-white'}`}
                  />
                  {i < arr.length - 1 && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 w-0.5 h-12 border border-primary border-dotted" />
                  )}
                </div>
                <Text variant="ui-label" className="text-black!">
                  {step}
                </Text>
              </div>
            ))}
          </div>

          <div className="w-full flex flex-col items-center max-md:hidden">
            {infoSteps.map((step, i, arr) => (
              <div
                key={i}
                className="grid grid-cols-[1fr_80px_1fr] w-full items-center mb-10 last:mb-0 relative"
              >
                {i % 2 === 0 ? (
                  <>
                    <div className="flex justify-end">
                      <div className="px-10 py-5 bg-white rounded-xl shadow-md font-semibold">
                        <Text variant="ui-label" className="text-black!">
                          {step}
                        </Text>
                      </div>
                    </div>
                    <div className="flex justify-center">
                      <div
                        className={`w-4 h-4 rounded-full border-2 z-10 ${i === arr.length - 1 ? 'bg-primary border-primary ring-4 ring-primary/20' : 'border-primary bg-white'}`}
                      />
                    </div>
                    <div />
                    {i < arr.length && (
                      <div
                        className={`absolute ${i == 0 ? 'top-1/2 h-[calc(50%+40px)]' : i == arr.length - 1 ? 'top-0 h-[calc(50%)]' : 'top-0 h-[calc(100%+40px)] '} left-1/2 -translate-x-1/2 w-0.5 border border-primary/50`}
                      />
                    )}
                  </>
                ) : (
                  <>
                    <div />
                    <div className="flex justify-center">
                      <div
                        className={`w-4 h-4 rounded-full border-2 z-10 ${i === arr.length - 1 ? 'bg-primary border-primary ring-4 ring-primary/20' : 'border-primary bg-white'}`}
                      />
                    </div>
                    <div className="flex justify-start">
                      <div className="px-10 py-5 bg-white rounded-xl shadow-md font-semibold">
                        <Text variant="ui-label" className="text-black!">
                          {step}
                        </Text>
                      </div>
                    </div>
                    {i < arr.length && (
                      <div
                        className={`absolute ${i == arr.length - 1 ? 'h-1/2' : 'h-[calc(100%+40px)]'} top-0 left-1/2 -translate-x-1/2 w-0.5 border border-primary/50`}
                      />
                    )}
                  </>
                )}
              </div>
            ))}
          </div>

          <div className="mt-20 flex justify-center">
            <Button className="w-80" onClick={() => setShowInfo(false)}>
              {infoStartButtonText}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <GradientBg />
      <div className="fixed w-screen bottom-0 h-2 z-50" />
      <div className="relative flex-1 z-20">
        <ClearBg />
        <Header
          title={t('diagnostic')}
          noBorder
          arrowPositon="left"
          onArrowClick={() => setShowInfo(true)}
        />

        <div className="px-4 md:px-12 pt-6 md:pt-10">
          <div className="mb-6 md:mb-10 text-left md:text-center">
            <div
              className="
              text-gray-700
              text-[16px] leading-[26px] md:text-[18px] md:leading-[30px]
              font-normal
              md:max-w-2xl mx-auto

              [&_p]:m-0
              [&_p+p]:mt-4

              [&_strong]:font-semibold
              [&_strong]:text-black

              [&_em]:italic
              [&_em]:text-gray-600

              [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:text-left
              [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:text-left
              [&_li+li]:mt-2
            "
              dangerouslySetInnerHTML={{ __html: diagnosticDescriptionHtml }}
            />
          </div>

          <div className="flex justify-center w-full">
            <QuizQuestion
              onSelect={handleSelect}
              currentQuestion={1}
              totalQuestions={totalQuestions}
              questionText={currentQuestion.question}
              options={currentQuestion.answers.map((a) => a.checkbox_text)}
              disableButton={isLoading}
            />
          </div>
        </div>
      </div>
    </>
  )
}