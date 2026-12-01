import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../atoms/Button'
import { Text } from '@/components/atoms/Text'

interface BaseQuizQuestionProps {
  currentQuestion: number
  totalQuestions: number
  questionText?: string
  options?: Array<string>
  onBack?: () => void
  disableButton?: boolean
}

type QuizQuestionProps = BaseQuizQuestionProps &
  (
    | {
      multiple?: false
      onSelect: (option: number) => void
    }
    | {
      multiple: true
      onSelect: (options: number[]) => void
    }
  )

export function QuizQuestion(props: QuizQuestionProps) {
  const {
    currentQuestion,
    totalQuestions,
    questionText,
    options,
    onBack,
    disableButton,
  } = props

  const { t } = useTranslation(['challenges', 'common'])

  const [selectedOptions, setSelectedOptions] = useState<number[]>([])

  const selectOption = (index: number) => {
    if (disableButton) return

    if (props.multiple) {
      setSelectedOptions((previous) =>
        previous.includes(index)
          ? previous.filter((selected) => selected !== index)
          : [...previous, index],
      )
    } else {
      setSelectedOptions([index])
    }
  }

  const handleSubmit = () => {
    if (disableButton || selectedOptions.length === 0) return

    if (props.multiple) {
      props.onSelect(selectedOptions)
    } else {
      props.onSelect(selectedOptions[0])
    }
  }

  return (
    <div className="relative pt-11 w-full">
      <div className="w-full absolute top-0 h-full bg-black/10 rounded-2xl pl-9 pt-3 -z-10">
        <Text variant="ui-label" className="text-black!">
          {t('challenges:question', {
            current: currentQuestion,
            total: totalQuestions,
          })}
        </Text>
      </div>

      <div className="bg-white rounded-2xl px-9 pt-10 pb-8">
        <Text variant="h4" className="text-black! mb-6">
          {questionText}
        </Text>

        {props.multiple && (
          <Text variant="ui-label" className="text-black! mb-4">
            {t('challenges:selectAllCorrectAnswers', {
              defaultValue: 'Select all correct answers.',
            })}
          </Text>
        )}

        <div className="flex flex-col gap-3 mb-8">
          {options?.map((option, i) => (
            <label
              key={i}
              className={`flex items-center justify-between w-full px-4 py-3 border rounded-[10px] cursor-pointer ${selectedOptions.includes(i)
                  ? 'border-primary bg-primary/10'
                  : 'bg-white'
                }`}
            >
              <Text variant="ui-label" className="text-black!">
                {option}
              </Text>

              <input
                type={props.multiple ? 'checkbox' : 'radio'}
                name={`q${currentQuestion}`}
                checked={selectedOptions.includes(i)}
                onChange={() => selectOption(i)}
                disabled={disableButton}
                className="ml-9 min-w-5 aspect-square accent-primary"
              />
            </label>
          ))}
        </div>

        <div className="flex gap-6 md:gap-8">
          {currentQuestion > 1 && (
            <Button
              onClick={onBack}
              variant="secondary"
              disabled={disableButton}
            >
              {t('common:back')}
            </Button>
          )}

          <Button
            onClick={handleSubmit}
            disabled={selectedOptions.length === 0 || disableButton}
          >
            {currentQuestion === totalQuestions
              ? t('common:submit')
              : t('common:next')}
          </Button>
        </div>
      </div>
    </div>
  )
}