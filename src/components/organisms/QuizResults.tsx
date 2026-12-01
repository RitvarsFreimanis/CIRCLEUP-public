import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from '@tanstack/react-router'
import { QuizDetailsDialog } from './QuizDetailsDialog'
import type { UserQuizAttempt } from '@/types/userdata'

import questionInverted from '@/assets/images/question-inverted.svg'
import { Text } from '@/components/atoms/Text'
import { Button } from '@/components/atoms/Button'

const formatDate = (dateString: string) => {
  let date = new Date(dateString)
  if (isNaN(date.getTime())) {
    const parts = dateString.split('.')
    if (parts.length === 3) {
      date = new Date(
        parseInt(parts[2]),
        parseInt(parts[1]) - 1,
        parseInt(parts[0]),
      )
    } else {
      return dateString
    }
  }
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const year = date.getFullYear()
  return `${day}/${month}/${year}`
}

const ScoreList = ({
  attempts,
  onViewDetails,
}: {
  attempts: Array<UserQuizAttempt>
  onViewDetails: (attempt: UserQuizAttempt) => void
}) => {
  const { t } = useTranslation(['challenges'])
  const highestScoreIndex = attempts.reduce(
    (bestIndex, current, index, arr) =>
      current.score > arr[bestIndex].score ? index : bestIndex,
    0,
  )
  return (
    <div className="bg-super-light-grey rounded-[10px] px-2 py-3 flex flex-col gap-1 w-full my-6">
      <div className="flex justify-between items-center p-2.5">
        <Text variant="small" className="flex-1 text-left">
          {t('challenges:attemptHeader')}
        </Text>
        <Text variant="small" className="flex-1 text-center">
          {t('challenges:scoreHeader')}
        </Text>
        <Text variant="small" className="flex-1 text-right">
          {t('challenges:dateHeader')}
        </Text>
      </div>

      {attempts.map((attempt, index) => (
        <div
          key={index}
          className={`${index == highestScoreIndex ? 'border-orange bg-orange/5' : 'bg-white'} flex flex-col items-center box-border py-3 px-2.5 border rounded-[10px]`}
        >
          {index == highestScoreIndex && (
            <Text className="text-orange! mb-2.5">
              {t('challenges:highestScore')}
            </Text>
          )}
          <div className="flex justify-between items-center w-full">
            <Text variant="small" className="text-black! flex-1 text-left">
              {t('challenges:attemptNumber', { number: index + 1 })}
            </Text>
            <Text variant="small" className="text-black! flex-1 text-center">
              {attempt.score + '%'}
            </Text>
            <Text variant="small" className="text-black! flex-1 text-right">
              {formatDate(attempt.date)}
            </Text>
          </div>
          {attempt.questionResults && (
            <div className="w-full mt-2">
              <Button
                variant="tertriary"

                onClick={() => onViewDetails(attempt)}
                className="text-orange hover:text-orange/80 text-xs w-full"
              >
                {t('challenges:viewDetails')}
              </Button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

interface QuizResultsProps {
  onRetake: () => void
  onContinue: () => void
  attempts: Array<UserQuizAttempt>
  disableContinue: boolean
  passed: boolean
  country: string
  hideActions?: boolean
}
export const QuizResults = ({
  onRetake,
  onContinue,
  attempts,
  disableContinue,
  passed,
  country,
  hideActions = false,
}: QuizResultsProps) => {
  const { t } = useTranslation(['challenges', 'common'])
  const { id } = useParams({ strict: false })
  const navigate = useNavigate()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedAttempt, setSelectedAttempt] =
    useState<UserQuizAttempt | null>(null)

  const handleViewDetails = (attempt: UserQuizAttempt) => {
    setSelectedAttempt(attempt)
    setDialogOpen(true)
  }

  return (
    <>
      <div className="py-5 px-4 shadow-5 rounded-[10px] bg-white flex flex-col items-center w-full max-w-[480px]">
        <img src={questionInverted} className="w-12 mb-2.5" />
        <Text variant="h4" mobileVariant="h3" className="text-black!">
          {passed ? t('challenges:gradeA') : t('challenges:tryAgain')}
        </Text>

        <ScoreList attempts={attempts} onViewDetails={handleViewDetails} />

        {!hideActions && (
          <div className="flex gap-6 md:gap-8 w-full">
            <Button variant="secondary" onClick={onRetake}>
              {t('challenges:retakeQuiz')}
            </Button>
            {passed ? (
              <Button onClick={onContinue} disabled={disableContinue}>
                {t('common:continue')}
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() =>
                  navigate({
                    to: '/challenges/$id/dashboard',
                    params: { id: id! },
                  })
                }
              >
                {t('challenges:showDashboard')}
              </Button>
            )}
          </div>
        )}
      </div>

      <QuizDetailsDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        attempt={selectedAttempt}
        country={country}
      />
    </>
  )
}
