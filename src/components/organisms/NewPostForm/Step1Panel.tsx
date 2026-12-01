import { useTranslation } from 'react-i18next'
import PlusIcon from '@/assets/icons/plus.svg?react'
import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import ArrowRightIcon from '@/assets/icons/arrow-right.svg?react'

interface Step1PanelProps {
  category: string | null
  onOpenCategoryDialog: () => void
  relatedChallenge: string | null
  relatedChallengeName: string | undefined
  onOpenChallengeDialog: () => void
  challengesLoading: boolean
  isLoadingImages: boolean
  prefilledChallengeId: string | undefined
  onContinue: () => void
}

export function Step1Panel({
  category,
  onOpenCategoryDialog,
  relatedChallenge,
  relatedChallengeName,
  onOpenChallengeDialog,
  challengesLoading,
  isLoadingImages,
  prefilledChallengeId,
  onContinue,
}: Step1PanelProps) {
  const { t } = useTranslation(['forms', 'common'])

  return (
    <div className="flex flex-col justify-between h-full">
      <div className="flex flex-col pt-6 px-4">
        <Text variant="h4" className="text-black! mb-6">
          {t('forms:postDetails')}
        </Text>
        <div className="bg-[#F9F9F9] h-px w-full" />
        <div className="my-4">
          <Text className="font-bold! mb-2 text-black!">
            {t('forms:chooseCategory')}
          </Text>
          <button
            className="border rounded-md w-full flex items-center justify-between py-2 px-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={onOpenCategoryDialog}
            disabled={!!relatedChallenge}
          >
            <span className={category ? 'text-black' : 'text-grey opacity-50'}>
              {category ?? t('forms:chooseCategory')}
            </span>
            <PlusIcon />
          </button>
        </div>

        <div>
          <Text className="font-bold! mb-2 text-black!">
            {t('forms:selectRelatedChallenge')}
          </Text>
          <button
            className="border rounded-md w-full flex items-center justify-between py-2 px-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={onOpenChallengeDialog}
            disabled={
              challengesLoading || isLoadingImages || !!prefilledChallengeId
            }
          >
            <span
              className={
                relatedChallenge ? 'text-black' : 'text-grey opacity-50'
              }
            >
              {relatedChallenge
                ? (relatedChallengeName ?? relatedChallenge)
                : isLoadingImages
                  ? t('forms:loadingChallengeImages')
                  : t('forms:selectRelatedChallenge')}
            </span>
            <PlusIcon />
          </button>
        </div>
      </div>
      <div className="border-t border-[#F9F9F9] w-full p-4 flex justify-end">
        <Button
          className="rounded-[20px] text-sm w-fit p-2.5 h-fit"
          onClick={onContinue}
          disabled={!category}
        >
          {t('common:continue')}
          <ArrowRightIcon className="size-4" />
        </Button>
      </div>
    </div>
  )
}
