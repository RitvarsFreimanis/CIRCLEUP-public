import { Link, useMatches } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Schema } from 'amplify/data/resource'
import CheckIcon from '@/assets/icons/check.svg?react'
import { Button } from '@/components/atoms/Button'
import { Dialog, DialogContent } from '@/components/atoms/Dialog'
import { Text } from '@/components/atoms/Text'
import { useStories } from '@/hooks/useStories'
import { useUserProfile } from '@/hooks/useUserProfile'
import { useReportDialog } from '@/components/organisms/ReportDialog'

interface StoryMoreDialogProps {
  selectedStory: Schema['Story']['type'] | null
  setSelectedStory: (story: Schema['Story']['type'] | null) => void
}

export const StoryMoreDialog = ({
  selectedStory,
  setSelectedStory,
}: StoryMoreDialogProps) => {
  const { t } = useTranslation(['common'])
  const matches = useMatches()
  const context = matches[0].context

  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false)

  const { data: userData, updateUserProfile } = useUserProfile({
    filter: {
      id: context.userId,
    },
  })

  const { deleteStory } = useStories({ enabled: false })

  const { open } = useReportDialog()
  const user = userData?.[0]
  if (!user || !selectedStory) return null
  const postSaved = user.savedPosts?.find((post) => post == selectedStory.id)

  const handleSavePost = () => {
    if (postSaved) {
      updateUserProfile({
        id: context.userId,
        savedPosts:
          user.savedPosts?.filter(
            (post) => post != selectedStory.id,
          ) || [],
      })
    } else {
      updateUserProfile({
        id: context.userId,
        savedPosts: [
          ...(user.savedPosts?.filter(
            (post) => post != selectedStory.id,
          ) || []),
          selectedStory.id,
        ],
      })
    }
  }

  const handleDeletePost = async () => {
    deleteStory({ id: selectedStory.id })
    setSelectedStory(null)
  }

  return (
    <>
      <Dialog
        open={!!selectedStory}
        onOpenChange={(e) => !e && setSelectedStory(null)}
      >
        <DialogContent
          showCloseButton={false}
          className="bg-grey border-none p-0 gap-0 w-64"
        >
          {selectedStory.owner === context.userId ? (
            <button
              onClick={() => handleDeletePost()}
              className="py-5 border-b border-white/10 cursor-pointer"
            >
              <Text variant="small" className="text-[#FF7777]!">
                {t('common:deletePost')}
              </Text>
            </button>
          ) : (
            <button
              onClick={() => open(selectedStory.id, 'story')}
              className="py-5 border-b border-white/10 cursor-pointer"
            >
              <Text variant="small" className="text-[#FF7777]!">
                {t('common:report')}
              </Text>
            </button>
          )}

          <button
            onClick={handleSavePost}
            className="py-5 border-b border-white/10 cursor-pointer"
          >
            <Text variant="small" className="text-white!">
              {postSaved
                ? t('common:unBookmarkPost')
                : t('common:bookmarkPost')}
            </Text>
          </button>
          <Link
            to="/profile/view/$id"
            params={{ id: selectedStory.owner }}
            className="py-5 border-b border-white/10 cursor-pointer"
          >
            <div className="flex justify-center items-center h-6 ">
              <Text variant="small" className="text-white!">
                {t('common:goToAccount')}
              </Text>
            </div>
          </Link>

          <button className="py-5" onClick={() => setSelectedStory(null)}>
            <Text
              variant="small"
              className="text-white! opacity-50 cursor-pointer"
            >
              {t('common:cancel')}
            </Text>
          </button>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <DialogContent
          className="bg-grey border-none gap-0 w-80 flex flex-col items-center p-8"
          showCloseButton={false}
        >
          <div className="mb-5 aspect-square rounded-full border border-secondary p-2.5">
            <CheckIcon className="size-6 text-secondary" />
          </div>
          <Text variant="h3" className="text-white! mb-3">
            {t('common:thanksForLettingUsKnow')}
          </Text>

          <Text variant="small" className="text-white! mb-8 text-center">
            {t('common:feedbackDescription')}
          </Text>
          <Button
            onClick={() => {
              setConfirmDialogOpen(false)
              setSelectedStory(null)
            }}
            variant="secondary"
            className="text-white"
          >
            {t('common:done')}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  )
}
