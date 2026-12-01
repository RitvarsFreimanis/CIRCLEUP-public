import { CheckCircle, XCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { UserQuizAttempt } from '@/types/userdata'
import { Text } from '@/components/atoms/Text'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/Dialog'
import { useContentByType } from '@/hooks/useContent'

interface QuizDetailsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  attempt: UserQuizAttempt | null
  country: string
}

export function QuizDetailsDialog({
  open,
  onOpenChange,
  attempt,
  country,
}: QuizDetailsDialogProps) {
  const { t } = useTranslation('challenges')
  const {
    data: quizContent,
    isLoading,
    error,
  } = useContentByType({
    type: 'quiz',
    code: attempt?.contentCode || '',
    country,
    enabled: open && !!attempt?.contentCode,
  })

  if (!attempt) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            <Text variant="h3">{t('quizDetails')}</Text>
          </DialogTitle>
        </DialogHeader>

        {isLoading && (
          <div className="py-8 text-center">
            <Text variant="body" className="text-gray-500">
              {t('loadingQuizDetails')}
            </Text>
          </div>
        )}

        {error && (
          <div className="py-8 text-center">
            <Text variant="body" className="text-red-500">
              {t('failedLoadQuizDetails')}
            </Text>
          </div>
        )}

        {quizContent && attempt.questionResults && (
          <div className="space-y-4">
            <div className="mb-4">
              <Text variant="body" className="text-gray-600">
                {t('score')}: {attempt.score}%
              </Text>
              <Text variant="small" className="text-gray-500">
                {new Date(attempt.date).toLocaleDateString('en-GB')}
              </Text>
            </div>

            <div className="space-y-3">
              {(() => {
                const questions = quizContent.block_data.data.questions || []
                const passingScore =
                  quizContent.block_data.data.passingScore ?? 100
                const passed = attempt.score >= passingScore
                return attempt.questionResults.map((result, index) => {
                  const question = questions[result.questionIndex]
                  const correctAnswer = passed
                    ? question?.answers?.find(
                        (a: { text: string; correct: boolean }) => a.correct,
                      )
                    : null
                  return (
                    <div
                      key={result.questionIndex}
                      className="flex items-start gap-3 rounded-lg border p-3"
                    >
                      {result.correct ? (
                        <CheckCircle className="mt-1 h-5 w-5 shrink-0 text-green-500" />
                      ) : (
                        <XCircle className="mt-1 h-5 w-5 shrink-0 text-red-500" />
                      )}
                      <div className="flex-1">
                        <Text variant="body" className="font-medium">
                          {t('question', {
                            current: index + 1,
                            total: questions.length,
                          })}
                        </Text>
                        <Text variant="body" className="mt-1">
                          {question?.question ||
                            t('question', {
                              defaultValue: 'Question text unavailable',
                              number: '',
                            })}
                        </Text>
                        {correctAnswer && (
                          <Text variant="small" className="mt-1 text-green-600">
                            {t('correctAnswer')}: {correctAnswer.text}
                          </Text>
                        )}
                      </div>
                    </div>
                  )
                })
              })()}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
