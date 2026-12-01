import { useTranslation } from 'react-i18next'
import { CategoryDialog } from './CategoryDialog'
import { ChallengeDialog } from './ChallengeDialog'
import { ImagePicker } from './ImagePicker'
import { Step1Panel } from './Step1Panel'
import { Step2Panel } from './Step2Panel'
import { Step3Panel } from './Step3Panel'
import { useNewPostForm } from './useNewPostForm'

import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { Text } from '@/components/atoms/Text'

interface NewPostFormProps {
  dialogOpen: boolean
  setDialogOpen: (newState: boolean) => void
  prefilledChallengeId?: string
}

const TOTAL_STEPS = 3

const showImagePicker: Record<1 | 2 | 3, boolean> = {
  1: true,
  2: false,
  3: true,
}

export function NewPostForm({
  dialogOpen,
  setDialogOpen,
  prefilledChallengeId,
}: NewPostFormProps) {
  const { t } = useTranslation(['forms', 'common'])
  const form = useNewPostForm(dialogOpen, setDialogOpen, prefilledChallengeId)

  const stepContent: Record<1 | 2 | 3, React.ReactNode> = {
    1: (
      <Step1Panel
        category={form.category}
        onOpenCategoryDialog={() => form.setCategoryDialogOpen(true)}
        relatedChallenge={form.relatedChallenge}
        relatedChallengeName={
          form.completedChallenges?.find(
            (c) => c.challengeId === form.relatedChallenge,
          )?.challengeName
        }
        onOpenChallengeDialog={() => form.setChallengeDialogOpen(true)}
        challengesLoading={form.challengesLoading}
        isLoadingImages={form.isLoadingImages}
        prefilledChallengeId={prefilledChallengeId}
        onContinue={form.handleContinue}
      />
    ),
    2: (
      <Step2Panel
        selectedEmoji={form.emoji}
        onSelectEmoji={form.setEmoji}
        answer1={form.answer1}
        onAnswer1Change={form.setAnswer1}
        answer2={form.answer2}
        onAnswer2Change={form.setAnswer2}
        answer3={form.answer3}
        onAnswer3Change={form.setAnswer3}
        onContinue={form.handleContinue}
      />
    ),
    3: (
      <Step3Panel
        selectedGroups={form.selectedGroups}
        onGlobalChange={(checked) =>
          form.setSelectedGroups((prev) => ({ ...prev, global: checked }))
        }
        onGroupChange={(groupId, checked) =>
          form.setSelectedGroups((prev) => ({
            ...prev,
            groups: checked
              ? [...prev.groups, groupId]
              : prev.groups.filter((x) => x !== groupId),
          }))
        }
        allGroups={form.allGroups}
        onPublish={form.handlePublish}
        publishDisabled={
          form.isPublishing ||
          !form.category ||
          (!form.selectedGroups.global &&
            form.selectedGroups.groups.length === 0)
        }
      />
    ),
  }

  const handleBack = () => {
    if (form.step === 1) form.handleDismiss()
    else form.setStep((form.step - 1) as 1 | 2 | 3)
  }

  return (
    <>
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          showCloseButton={false}
          className="p-0 w-screen max-md:h-dvh max-md:max-w-none sm:max-w-none md:max-w-[800px] md:max-h-[90vh] max-md:overflow-y-auto md:overflow-hidden max-md:rounded-none flex flex-col gap-0"
          aria-description="Create a new post dialog"
        >
          <div className="border-b w-full flex justify-center items-center py-3 sticky top-0 z-10 bg-white">
            <button
              type="button"
              onClick={handleBack}
              className="absolute left-4"
            >
              <Text variant="ui-label" className="text-[#191919]!">
                {form.step === 1 ? t('common:cancel') : t('common:back')}
              </Text>
            </button>
            <DialogTitle>
              <Text variant="ui-label">
                {t('forms:step', { current: form.step, total: TOTAL_STEPS })}
              </Text>
            </DialogTitle>
          </div>

          <div className="md:flex flex-1 min-h-0 md:overflow-hidden">
            {showImagePicker[form.step] && (
              <ImagePicker
                previewUrls={form.previewUrls}
                gridLayout={form.gridLayout}
                editable={form.step === 1}
                onRemoveImage={form.handleRemoveImage}
                onImageChange={form.handleImageChange}
              />
            )}

            <div className="w-full min-h-0 max-md:overflow-visible md:overflow-y-auto">
              {stepContent[form.step]}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <CategoryDialog
        open={form.categoryDialogOpen}
        onOpenChange={form.setCategoryDialogOpen}
        onSelect={(cat) => form.setCategory(cat)}
      />

      <ChallengeDialog
        open={form.challengeDialogOpen}
        onOpenChange={form.setChallengeDialogOpen}
        completedChallenges={form.completedChallenges}
        isLoading={form.challengesLoading}
        onSelect={(challengeId, cat) => {
          form.setRelatedChallenge(challengeId)
          form.setCategory(cat)
        }}
        onClear={() => form.setRelatedChallenge(null)}
      />
    </>
  )
}
