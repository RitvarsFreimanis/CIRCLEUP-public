import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'

import type { UserQuizAttempt } from '@/types/userdata'

import { ClearBg } from '@/components/organisms/ClearBg'
import { GradientBg } from '@/components/organisms/GradientBg'
import { Header } from '@/components/organisms/Header'
import { QuizProgressBar } from '@/components/organisms/QuizProgressBar'
import { QuizQuestion } from '@/components/organisms/QuizQuestion'
import { QuizResults } from '@/components/organisms/QuizResults'
import { useSecureChallengeProgression } from '@/hooks/useChallengeProgress'
import { useNodeContent } from '@/hooks/useNodeContent'

export const Route = createFileRoute('/_authed/challenges/$id/nodes/quiz')({
  component: RouteComponent,
})


function RouteComponent() {
  const queryClient = useQueryClient()
  const { t } = useTranslation('challenges')
  const { id } = Route.useParams()
  const { currentNode, userChallengeData, country, canGoBack } =
    useChallengeRouteData()

  const { progressChallengeAsync, isLoading } = useSecureChallengeProgression({
    challengeId: id,
  })

  const { data, loadingElement, errorElement } = useNodeContent({
    currentNode,
    expectedType: 'quiz',
    country,
  })

  const nodeAttempts = userChallengeData.quizAttempts.filter(
    (a) => a.contentCode === currentNode.contentCode,
  )

  const hasExistingAttempts = nodeAttempts.length > 0

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [userAnswers, setUserAnswers] = useState<
    Array<{ questionIndex: number; selectedOptionIndexes: number[] }>
  >([])
  const [quizCompleted, setQuizCompleted] = useState(hasExistingAttempts)
  const [localAttempts, setLocalAttempts] =
    useState<Array<UserQuizAttempt>>(nodeAttempts)

  const handleSkip = async () => {
    try {
      await progressChallengeAsync({
        actionType: 'CONTINUE',
        actionData: { skipped: true },
      })
    } catch (error) {
      toast.error('Failed to skip quiz')
      console.error('Skip error:', error)
    }
  }

  const questions = data?.questions ?? []
  const passingScore = data?.passingScore || 100

  const hasPassed = localAttempts.some((a) => a.score >= passingScore)

  if (loadingElement) return loadingElement
  if (errorElement) return errorElement

  const totalQuestions = questions.length
  const currentQuestion = questions[currentQuestionIndex]

  if (!quizCompleted && !currentQuestion) return null

  const handleSelect = async (options: number[]) => {
    const newAnswer = {
      questionIndex: currentQuestionIndex,
      selectedOptionIndexes: options,
    }
    const allAnswers = [...userAnswers, newAnswer]
    setUserAnswers(allAnswers)

    if (currentQuestionIndex < totalQuestions - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1)
    } else {
      try {
        const result = await progressChallengeAsync({
          actionType: 'QUIZ_SUBMIT',
          actionData: { answers: allAnswers },
        })

        if (result?.success && result.validationResult) {
          const parsedResult =
            typeof result.validationResult === 'string'
              ? JSON.parse(result.validationResult)
              : result.validationResult
          const newAttempt: UserQuizAttempt = {
            nodeId: currentNode.id,
            contentCode: currentNode.contentCode,
            score: parsedResult.score,
            date: new Date().toISOString(),
            questionResults: parsedResult.questionResults,
          }
          setLocalAttempts((prev) => [...prev, newAttempt])
          setQuizCompleted(true)

          queryClient.invalidateQueries({ queryKey: ['challengeQuizzes'] })
        } else if (!result?.success) {
          toast.error(result?.error || 'Quiz submission failed')
          if (result?.validationResult) {
            setQuizCompleted(true)
          }
        }
      } catch (error) {
        toast.error('Failed to submit quiz')
        console.error('Quiz submission error:', error)
      }
    }
  }

  const handleBack = async () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex((prev) => prev - 1)
      setUserAnswers((prev) => prev.slice(0, -1))
    } else if (currentQuestionIndex === 0 && canGoBack) {
      try {
        await progressChallengeAsync({
          actionType: 'GO_BACK',
          actionData: undefined,
        })
      } catch (error) {
        toast.error('Failed to go back')
        console.error('Back error:', error)
      }
    }
  }

  const handleRetake = () => {
    setUserAnswers([])
    setCurrentQuestionIndex(0)
    setQuizCompleted(false)
  }

  const handleContinue = async () => {
    if (hasPassed) {
      try {
        await progressChallengeAsync({
          actionType: 'CONTINUE',
        })
      } catch (error) {
        toast.error('Failed to progress challenge')
        console.error('Continue error:', error)
      }
    } else {
      toast.error('You must pass the quiz to continue')
    }
  }

  const headerText = () => {
    const halfwayIndex = Math.round(totalQuestions * 0.5) - 1
    const almostIndex = Math.round(totalQuestions * 0.8) - 1

    switch (currentQuestionIndex) {
      case 0:
        return t('goodLuck')
      case halfwayIndex:
        return t('halfwayThere')
      case almostIndex:
        return t('almostThere')
      case totalQuestions - 1:
        return t('finalQuestion')
      default:
        return ''
    }
  }

  return (
    <>
      <GradientBg />
      <div className="fixed w-screen bottom-0 h-2 z-50" />
      <div className="relative flex-1 z-20">
        <ClearBg />

        {!quizCompleted ? (
          <Header
            title={headerText()}
            noBorder
            arrowPositon={
              currentQuestionIndex > 0 || canGoBack ? 'left' : undefined
            }
            onArrowClick={handleBack}
          />
        ) : (
          <Header title={t('results')} noBorder />
        )}
        {!quizCompleted && (
          <div className="px-6 md:px-20">
            <QuizProgressBar
              current={currentQuestionIndex + 1}
              total={totalQuestions}
            />
          </div>
        )}
        <div className="px-2.5 md:px-12 py-8 flex justify-center">
          {!quizCompleted ? (
            <QuizQuestion
              key={currentQuestionIndex}
              multiple
              onSelect={handleSelect}
              onBack={handleBack}
              currentQuestion={currentQuestionIndex + 1}
              totalQuestions={totalQuestions}
              questionText={currentQuestion.question}
              options={currentQuestion.answers.map((a: any) => a.text)}
              disableButton={isLoading}
            />
          ) : (
            <QuizResults
              onRetake={handleRetake}
              onContinue={handleContinue}
              attempts={localAttempts}
              disableContinue={isLoading}
              passed={hasPassed}
              country={country}
            />
          )}
        </div>
      </div>
    </>
  )
}
