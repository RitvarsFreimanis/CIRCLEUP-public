import { createFileRoute, useMatches, useRouter } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'

import BookmarkIcon from '@/assets/icons/bookmark.svg?react'
import { Button } from '@/components/atoms/Button'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { Textarea } from '@/components/atoms/Textarea'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { SectionTab } from '@/components/atoms/SectionTab'
import { Text } from '@/components/atoms/Text'
import { ClearBg } from '@/components/organisms/ClearBg'
import { FeedPost, StoryImages } from '@/components/organisms/FeedPost'
import { Header } from '@/components/organisms/Header'
import { useStories } from '@/hooks/useStories'
import { useUserProfile } from '@/hooks/useUserProfile'

type Story = Schema['Story']['type']

export const Route = createFileRoute('/_authed/profile/my-posts/$mode')({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['profile', 'common'])
  const { mode } = Route.useParams()
  const isSavedPosts = mode === 'saved'

  const [selectedStory, setSelectedStory] = useState<Story | undefined>()
  const [dialogOpen, setDialogOpen] = useState(false)

  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [editingStory, setEditingStory] = useState<Story | null>(null)
  const [editAnswer1, setEditAnswer1] = useState('')
  const [editAnswer2, setEditAnswer2] = useState('')
  const [editAnswer3, setEditAnswer3] = useState('')
  const [editImages, setEditImages] = useState<Array<File>>([])
  const editFileInputRef = useRef<HTMLInputElement | null>(null)
  const [editExistingImageNames, setEditExistingImageNames] = useState<
    Array<string>
  >([])
  const [editImagePreviews, setEditImagePreviews] = useState<Array<string>>([])

  const router = useRouter()
  const matches = useMatches()
  const context = matches[0].context

  const { data: userData } = useUserProfile({
    filter: { id: context.userId },
  })

  const user = userData?.[0]

  const { data: stories, isLoading, updateStoryAsync, isUpdating } = useStories({
    filter: {
      owner: isSavedPosts ? undefined : context.userId,
      ids:
        isSavedPosts && user?.savedPosts
          ? (user.savedPosts as Array<string>)
          : undefined,
    },
    enabled: !!(isSavedPosts && user?.savedPosts?.length) || !isSavedPosts,
  })

  const handleSave = () => {
    if (isSavedPosts) {
      setDialogOpen(false)
    }
  }

  const openEditDialog = (story: Story) => {
    setEditingStory(story)
    setEditAnswer1(story.answer1 || '')
    setEditAnswer2(story.answer2 || '')
    setEditAnswer3(story.answer3 || '')
    setEditImages([])
    setEditImagePreviews([])
    setEditExistingImageNames(
      (story.imageNames || []).filter(Boolean) as Array<string>,
    )
    setEditDialogOpen(true)
  }

  const handleEditSave = async () => {
    if (!editingStory) return

    try {
      await updateStoryAsync({
        id: editingStory.id,
        answer1: editAnswer1,
        answer2: editAnswer2,
        answer3: editAnswer3,
        existingImageNames: editExistingImageNames,
        imageFiles: editImages.length > 0 ? editImages : undefined,
      })

      toast.success(t('profile:storyUpdated'))
      setEditDialogOpen(false)
      setEditingStory(null)
      setEditImages([])
    } catch (error) {
      console.error(error)
      toast.error(t('profile:storyUpdateFailed'))
    }
  }

  return (
    <div className="relative flex flex-col pb-8 md:pb-16">
      <ClearBg />

      <Header title={t('profile:myPosts')} className="max-md:hidden" />

      <Header
        title={t('profile:myPosts')}
        arrowPositon="left"
        arrowTo="/profile/view/0"
        className="md:hidden"
      />

      <div className="flex my-6 md:my-8 gap-3 ml-2.5 md:ml-12">
        <SectionTab
          label={t('profile:saved')}
          selected={location.pathname.includes('/saved')}
          onClick={() =>
            router.navigate({
              to: '/profile/my-posts/$mode',
              params: { mode: 'saved' },
            })
          }
          alternative
        />

        <SectionTab
          label={t('profile:posted')}
          selected={location.pathname.includes('/posted')}
          onClick={() =>
            router.navigate({
              to: '/profile/my-posts/$mode',
              params: { mode: 'posted' },
            })
          }
          alternative
        />
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          className="p-0 rounded-lg pb-4"
          aria-describedby={undefined}
        >
          <DialogTitle className="sr-only">
            {selectedStory?.title || t('profile:myPosts')}
          </DialogTitle>

          <div className="rounded-lg overflow-hidden">
            <FeedPost
              story={selectedStory}
              hideHeader
              onSave={handleSave}
              ownedPost={mode === 'posted'}
              setSelectedStory={setDialogOpen}
              onEdit={() => {
                if (!selectedStory) return
                setDialogOpen(false)
                openEditDialog(selectedStory)
              }}
            />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogTitle>{t('profile:editStory')}</DialogTitle>

          <div className="flex flex-col gap-4">
            <Textarea
              value={editAnswer1}
              onChange={(e) => setEditAnswer1(e.target.value)}
              placeholder={t('profile:answer1')}
            />

            <Textarea
              value={editAnswer2}
              onChange={(e) => setEditAnswer2(e.target.value)}
              placeholder={t('profile:answer2')}
            />

            <Textarea
              value={editAnswer3}
              onChange={(e) => setEditAnswer3(e.target.value)}
              placeholder={t('profile:answer3')}
            />


            {editingStory && editExistingImageNames.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {editExistingImageNames.map((imageName) => (
                  <div key={imageName} className="relative aspect-square overflow-hidden rounded-xl bg-gray-100">
                    <StoryImages
                      imageNames={[imageName]}
                      id={editingStory.id}
                      title={editingStory.title}
                      disableCarousel
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setEditExistingImageNames((prev) =>
                          prev.filter((name) => name !== imageName),
                        )
                      }
                      className="absolute top-1 right-1 rounded-full bg-black/70 px-2 py-1 text-xs text-white"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            {editImagePreviews.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {editImagePreviews.map((url, index) => (
                  <div key={url} className="relative aspect-square overflow-hidden rounded-xl bg-gray-100">
                    <img src={url} alt="" className="h-full w-full object-cover" />

                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(url)
                        setEditImagePreviews((prev) => prev.filter((_, i) => i !== index))
                        setEditImages((prev) => prev.filter((_, i) => i !== index))
                      }}
                      className="absolute top-1 right-1 rounded-full bg-black/70 px-2 py-1 text-xs text-white"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <input
              ref={editFileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files || [])

                setEditImages((prev) => [...prev, ...files])
                setEditImagePreviews((prev) => [
                  ...prev,
                  ...files.map((file) => URL.createObjectURL(file)),
                ])

                e.target.value = ''
              }}
            />

            <Button
              variant="secondary"
              onClick={() => editFileInputRef.current?.click()}
            >
              {t('profile:replaceImages')}
            </Button>

            {editImages.length > 0 && (
              <Text variant="small">
                {t('profile:newImagesSelected', {
                  count: editImages.length,
                })}
              </Text>
            )}

            <Button onClick={handleEditSave} disabled={isUpdating}>
              {isUpdating ? t('profile:saving') : t('profile:saveChanges')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="md:px-12">
        {!isLoading ? (
          stories.length > 0 ? (
            <div className="grid grid-cols-2 gap-1">
              {stories.map((story) => (
                <button
                  key={story.id}
                  onClick={() => {
                    setSelectedStory(story)
                    setDialogOpen(true)
                  }}
                  className="cursor-pointer w-full aspect-square md:rounded-lg overflow-hidden relative"
                >
                  <StoryImages
                    imageNames={story.imageNames}
                    id={story.id}
                    title={story.title}
                    disableCarousel
                  />

                  {!isSavedPosts &&
                    story.bookmarkCount &&
                    story.bookmarkCount > 0 && (
                      <div className="absolute bottom-2 left-2 flex items-center gap-1 bg-black/60 px-2 py-1 rounded-md">
                        <BookmarkIcon className="size-3 fill-white stroke-white" />

                        <Text
                          variant="small"
                          className="text-white font-semibold"
                        >
                          {story.bookmarkCount}
                        </Text>
                      </div>
                    )}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex justify-center">
              <Text>{t('profile:noPostsFound')}</Text>
            </div>
          )
        ) : (
          <div className="flex justify-center">
            <LoadingSpinner />
          </div>
        )}
      </div>
    </div>
  )
}