import { useTranslation } from 'react-i18next'
import ArrowRightIcon from '@/assets/icons/arrow-right.svg?react'
import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { Textarea } from '@/components/atoms/Textarea'

const EMOJIS = [
  'happy',
  'excited',
  'surprised',
  'empowered',
  'curious',
  'proud',
  'satisfied',
  'at-ease',
  'pleased',
  'connected',
  'appreciated',
  'fulfilled',
] as const

type Emoji = (typeof EMOJIS)[number]

interface Step2PanelProps {
  selectedEmoji: string | null
  onSelectEmoji: (emoji: string | null) => void
  answer1: string
  onAnswer1Change: (value: string) => void
  answer2: string
  onAnswer2Change: (value: string) => void
  answer3: string
  onAnswer3Change: (value: string) => void
  onContinue: () => void
}

export function Step2Panel({
  selectedEmoji,
  onSelectEmoji,
  answer1,
  onAnswer1Change,
  answer2,
  onAnswer2Change,
  answer3,
  onAnswer3Change,
  onContinue,
}: Step2PanelProps) {
  const { t } = useTranslation(['forms', 'common'])

  const handleSelect = (emoji: Emoji) => {
    onSelectEmoji(selectedEmoji === emoji ? null : emoji)
  }

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      <div className="flex flex-col pt-6 px-4 overflow-y-auto min-h-0">
        <Text className="text-black! mb-3">{t('forms:wevePrepared')}</Text>
        <Text variant="h4" className="text-black! mb-6">
          {t('forms:youMayReflect')}
        </Text>
        <div className="bg-[#F9F9F9] h-px w-full mb-4" />

        <Text variant="ui-label" className="text-black! mb-1">
          1. {t('forms:storyQuestion1Title')}
        </Text>
        <Text className="mb-3">{t('forms:storyQuestion1SubTitle')}</Text>
        <Textarea
          className="mb-5"
          value={answer1}
          onChange={(e) => onAnswer1Change(e.target.value)}
        />

        <Text variant="ui-label" className="text-black! mb-1">
          2. {t('forms:storyQuestion2Title')}
        </Text>
        <Text className="mb-3">{t('forms:storyQuestion2SubTitle')}</Text>
        <Textarea
          className="mb-5"
          value={answer2}
          onChange={(e) => onAnswer2Change(e.target.value)}
        />

        <Text variant="ui-label" className="text-black! mb-1">
          3. {t('forms:storyQuestion3Title')}
        </Text>
        <Text className="mb-3">{t('forms:storyQuestion3SubTitle')}</Text>
        <Textarea
          className="mb-5"
          value={answer3}
          onChange={(e) => onAnswer3Change(e.target.value)}
        />

        <div className="border-t border-[#F9F9F9] w-full md:p-4 max-md:pb-4 gap-4 flex max-md:flex-col md:flex-wrap items-center">
          <Text variant="secondary-small" className="text-black!">
            {t('forms:howDoYouFeel')}
          </Text>

          <div className="flex gap-1 border rounded-[56px] max-md:w-full p-4 md:p-1 max-md:grid grid-cols-6">
            {EMOJIS.map((emoji) => {
              const selected = selectedEmoji === emoji
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleSelect(emoji)}
                  className={`size-8 ring-4 ring-inset -ring-offset-4 rounded-full transition-all ${selected ? 'ring-primary' : 'ring-transparent'
                    }`}
                >
                  <img
                    src={`/emojis/${emoji}.svg`}
                    alt={emoji}
                    className="h-full w-full"
                  />
                </button>
              )
            })}
          </div>
          <Button
            className="rounded-[20px] text-sm w-fit p-2.5 h-fit md:ml-auto shrink-0 max-md:w-full max-md:justify-center"
            onClick={onContinue}
            disabled={false}
          >
            {t('common:continue')}
            <ArrowRightIcon className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
