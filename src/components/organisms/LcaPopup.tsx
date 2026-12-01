import { useTranslation } from 'react-i18next'

import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { Text } from '@/components/atoms/Text'
import { Button } from '@/components/atoms/Button'

interface LcaPopupProps {
  isOpen: boolean
  challengeTitle: string
  taskTitle?: string
  isCompletion?: boolean
  isBusy?: boolean
  onRecordSavings: () => void
  onNoSavings?: () => void
  onRemindLater: () => void
}

export function LcaPopup({
  isOpen,
  challengeTitle,
  taskTitle,
  isCompletion = false,
  isBusy = false,
  onRecordSavings,
  onNoSavings,
  onRemindLater,
}: LcaPopupProps) {
  const { t } = useTranslation('forms')

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isBusy) {
          onRemindLater()
        }
      }}
    >
      <DialogContent showCloseButton={!isBusy} className="flex flex-col gap-5">
        <DialogTitle>
          {isCompletion
            ? t('lcaPopup.completionTitle', {
                defaultValue: 'Great work completing your challenge!',
              })
            : t('lcaPopup.taskTitle', {
                defaultValue: 'Great work completing your task!',
              })}
        </DialogTitle>

        <div className="flex flex-col gap-2">
          <Text className="font-bold! text-black!">{challengeTitle}</Text>

          {taskTitle && <Text>{taskTitle}</Text>}

          <Text>
            {t('lcaPopup.description', {
              defaultValue:
                'Take a moment to record what you saved. Your answers help calculate your environmental impact. Please add any new savings to the items already recorded for this challenge.',
            })}
          </Text>
        </div>

        <div className="flex w-full flex-col gap-3">
          <Button
            type="button"
            disabled={isBusy}
            onClick={onRecordSavings}
            className="w-full"
          >
            {t('lcaPopup.recordSavings', {
              defaultValue: 'Record my savings',
            })}
          </Button>

          {onNoSavings && (
            <Button
              type="button"
              variant="secondary"
              disabled={isBusy}
              onClick={onNoSavings}
              className="w-full"
            >
              {t('lcaPopup.noSavings', {
                defaultValue: 'I didn’t save anything',
              })}
            </Button>
          )}

          <Button
            type="button"
            variant="secondary"
            disabled={isBusy}
            onClick={onRemindLater}
            className="w-full"
          >
            {t('lcaPopup.remindLater', {
              defaultValue: 'Remind me later',
            })}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
