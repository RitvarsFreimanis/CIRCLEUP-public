import { useTranslation } from 'react-i18next'

import type { StoryCategory } from './useNewPostForm'

import { Dialog, DialogContent } from '@/components/atoms/Dialog'
import { Text } from '@/components/atoms/Text'

interface CompletedChallenge {
  challengeId: string
  challengeName: string
  category: string
  completedAt: string
}

interface ChallengeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  completedChallenges: Array<CompletedChallenge> | undefined
  isLoading: boolean
  onSelect: (challengeId: string, category: StoryCategory) => void
  onClear: () => void
}

export function ChallengeDialog({
  open,
  onOpenChange,
  completedChallenges,
  isLoading,
  onSelect,
  onClear,
}: ChallengeDialogProps) {
  const { t } = useTranslation(['forms', 'common'])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="p-0 rounded-md border-none gap-0"
        aria-description="Challenge selection dialog"
      >
        <div className="bg-accent py-2 px-3 rounded-t-md">
          <Text variant="small" className="text-black!">
            {t('forms:recentChallenges')}
          </Text>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {isLoading ? (
            <div className="p-3 text-center">
              <Text variant="small" className="text-grey">
                {t('common:loading')}
              </Text>
            </div>
          ) : completedChallenges && completedChallenges.length > 0 ? (
            <>
              <button
                onClick={() => {
                  onClear()
                  onOpenChange(false)
                }}
                className="w-full text-left cursor-pointer bg-white border-b p-3 last:rounded-b-md hover:bg-gray-50 flex gap-2 items-center"
              >
                <Text variant="ui-label" className="text-black!">
                  {t('forms:clearSelection')}
                </Text>
              </button>
              {completedChallenges.map((challenge) => (
                <button
                  key={challenge.challengeId}
                  onClick={() => {
                    onSelect(
                      challenge.challengeId,
                      challenge.category as StoryCategory,
                    )
                    onOpenChange(false)
                  }}
                  className="w-full text-left cursor-pointer bg-white border-b p-3 last:rounded-b-md hover:bg-gray-50 flex gap-2 items-center"
                >
                  <Text variant="ui-label" className="text-black!">
                    {challenge.challengeName}
                  </Text>
                  <Text variant="small" className="text-grey">
                    {new Date(challenge.completedAt).toLocaleDateString(
                      'en-GB',
                    )}
                  </Text>
                </button>
              ))}
            </>
          ) : (
            <div className="p-3 text-center">
              <Text variant="small" className="text-grey">
                {t('forms:noChallengesCompleted')}
              </Text>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
