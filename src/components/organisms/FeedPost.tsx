import { Link, useMatches } from '@tanstack/react-router'
import useEmblaCarousel from 'embla-carousel-react'
import { Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useQuery } from '@tanstack/react-query'
import { TranslateText } from '@/components/organisms/TranslateText'

import type { Schema } from 'amplify/data/resource'

import BookmarkIcon from '@/assets/icons/bookmark.svg?react'
import DotIcon from '@/assets/icons/dots.svg?react'
import { Text } from '@/components/atoms/Text'
import { useImages } from '@/hooks/useImages'
import { useStories } from '@/hooks/useStories'
import { useStoryComments } from '@/hooks/useStoryComments'
import { useUserProfile } from '@/hooks/useUserProfile'
import { amplifyClient } from '@/utils/amplifyClient'
import { truncateText } from '@/utils/utils'

type Story = Schema['Story']['type']

interface FeedPostProps {
  story?: Story
  hideHeader?: boolean
  setSelectedStory?: (story: Story | null) => void
  onSave?: () => void
  ownedPost?: boolean
  onEdit?: () => void
}


export function FeedPost({
  story,
  setSelectedStory,
  hideHeader,
  onSave,
  ownedPost,
  onEdit,
}: FeedPostProps) {
  const { t } = useTranslation(['common', 'forms'])
  const [expanded, setExpanded] = useState(false)


  const { deleteStory, updateBookmarkCountAsync } = useStories({
    enabled: false,
  })

  const matches = useMatches()
  const context = matches[0].context

  const { data: storyUserData, updateUserProfileAsync } = useUserProfile({
    filter: {
      id: story?.owner,
    },
  })

  const { data: ourUserData } = useUserProfile({
    filter: {
      id: context.userId,
    },
  })

  const storyUser = storyUserData?.[0]
  const ourUser = ourUserData?.[0]

  const { data: image, error } = useImages({
    params: {
      resourceId: storyUser?.id || '',
      fileName: storyUser?.profilePictureName || '',
      resourceType: 'userdata',
    },
  })

  const { data: challengeData } = useQuery({
    queryKey: ['challenge', story?.challengeId],
    queryFn: async () => {
      const { data } = await amplifyClient.models.Challenge.get({
        id: story!.challengeId!,
      })
      return data
    },
    enabled: !!story?.challengeId && expanded,
    staleTime: 5 * 60 * 1000,
  })

  if (!story || !ourUser || !storyUser) return null

  const hiddenStoryImageStatuses = [
    'AUTO_REJECTED',
    'ADMIN_REJECTED',
  ] as const

  if (
    story.imageNames?.some(Boolean) &&
    story.imageModerationStatus &&
    hiddenStoryImageStatuses.includes(story.imageModerationStatus as any)
  ) {
    return null
  }

  const postSaved = ourUser.savedPosts?.find((post) => post === story.id)

  const handleSavePost = async () => {
    const action = postSaved ? 'unbookmark' : 'bookmark'

    if (postSaved) {
      await updateUserProfileAsync({
        id: ourUser.id,
        savedPosts:
          ourUser.savedPosts?.filter((post) => post !== story.id) || [],
      })
    } else {
      await updateUserProfileAsync({
        id: ourUser.id,
        savedPosts: [
          ...(ourUser.savedPosts?.filter((post) => post !== story.id) || []),
          story.id,
        ],
      })
    }

    await updateBookmarkCountAsync({
      storyId: story.id,
      action,
    })

    onSave?.()
  }

  const handleDeletePost = () => {
    deleteStory({ id: story.id })
    toast.success(t('storyDeleted'))
    setSelectedStory?.(null)
  }

  const oldPost = !!story.title

  const storyBody = [story.answer1, story.answer2, story.answer3]
    .map((value) => value?.trim())
    .filter(Boolean)
    .join('\n\n')

  return (
    <div>
      {!hideHeader && (
        <div className="flex justify-between items-center mx-2.5 mb-2">
          <Link
            to="/profile/view/$id"
            params={{ id: storyUser.id }}
            className="flex gap-2.5 items-center"
          >
            <div className="size-7 bg-bright-grey rounded-full overflow-hidden">
              {!error && image?.[0]?.signedUrl ? (
                <img
                  src={image[0].signedUrl}
                  alt={t('userImage')}
                  className="w-full h-full object-cover relative rounded-full"
                />
              ) : (
                <ProfilePlaceholderIcon />
              )}
            </div>

            <Text variant="small" className="font-bold!">
              {truncateText(storyUser.name)}
            </Text>
          </Link>

          <button
            onClick={() => setSelectedStory?.(story)}
            className="cursor-pointer"
          >
            <DotIcon />
          </button>
        </div>
      )}

      <StoryImages
        imageNames={story.imageNames}
        id={story.id}
        title={story.title}
        answer1={story.answer1}
        answer2={story.answer2}
        answer3={story.answer3}
        emoji={story.emoji}
        imageModerationStatus={story.imageModerationStatus}
      />

      {ownedPost ? (
        <div className="flex items-center gap-4 mx-4 mb-4">

          <button
            onClick={onEdit}
            className="flex items-center gap-2"
          >
            ✏️
            {t('profile:edit')}
          </button>

          <button
            onClick={handleDeletePost}
            className="flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            {t('deletePost')}
          </button>

        </div>

      ) : (
        <button
          onClick={handleSavePost}
          className="flex items-center mb-4 gap-2 mx-4"
        >
          <BookmarkIcon
            className={`${postSaved ? 'stroke-primary fill-primary' : 'stroke-[#ACACAC]'
              } size-4`}
          />

          <Text variant="small" className="text-black!">
            {postSaved ? t('saved') : t('save')}
          </Text>
        </button>
      )}

      <div className="mx-4">
        {oldPost ? (
          <Text variant="small">
            {expanded ? story.title : truncateText(story.title, 100)}

            {story.title && story.title.length > 100 && (
              <button
                onClick={() => setExpanded((prev) => !prev)}
                className="text-gray-700 ml-1 font-medium"
              >
                {expanded ? t('less') : t('more')}
              </button>
            )}
          </Text>
        ) : (
          <Text variant="small">
            {expanded ? (
              <>
                <TranslateText text={storyBody} />

                {challengeData && (
                  <>
                    <br />
                    <br />
                    <Text variant="small">{t('partOfChallenge')}:</Text>
                    <br />
                    <Text variant="small" className="text-black! font-bold!">
                      {challengeData?.title}
                    </Text>
                    <br />
                  </>
                )}
              </>
            ) : (
              <Text variant="small" className="mb-3">
                {truncateText(story.answer1, 50)}
              </Text>
            )}

            <button
              onClick={() => setExpanded((prev) => !prev)}
              className={`text-gray-700 ${!challengeData && 'ml-1'
                } font-medium`}
            >
              {expanded ? t('less') : t('more')}
            </button>
          </Text>
        )}
      </div>

      <StoryComments storyId={story.id} />
    </div>
  )
}

function StoryComments({ storyId }: { storyId: string }) {
  const { t } = useTranslation(['common'])
  const [composerOpen, setComposerOpen] = useState(false)
  const [commentsOpen, setCommentsOpen] = useState(false)

  const { data: comments = [], createReaction, createGuidedComment } =
    useStoryComments({ storyId, enabled: true })

  const visibleComments = comments

  return (
    <div className="mx-4 mt-4 border-t pt-3">
      <div className="flex items-center gap-2 mb-3">
        <button
          onClick={() => setComposerOpen((prev) => !prev)}
          className="px-3 py-1.5 rounded-full bg-white border border-black/10 shadow-sm text-xs font-medium text-gray-700"
        >
          {composerOpen ? t('cancel') : t('reactOrComment')}
        </button>

        {comments.length > 0 && (
          <button
            onClick={() => setCommentsOpen((prev) => !prev)}
            className="px-3 py-1.5 rounded-full bg-white border border-black/10 shadow-sm text-xs font-medium text-gray-700"
          >
            {commentsOpen
              ? t('hideComments')
              : t('viewComments', { count: comments.length })}
          </button>
        )}
      </div>

      {composerOpen && (
        <div className="rounded-2xl bg-bright-grey p-3 mb-3">
          <Text variant="small" className="mb-2 text-black/60!">
            {t('chooseReactionOrComment')}
          </Text>

          <div className="flex gap-2 mb-3 flex-wrap">
            {[
              { reaction: 'LIKE', label: '👍' },
              { reaction: 'LOVE', label: '❤️' },
              { reaction: 'INSIGHTFUL', label: '💡' },
              { reaction: 'TRIED_IT', label: '✅' },
              { reaction: 'THANKS', label: '🙏' },
            ].map((item) => (
              <button
                key={item.reaction}
                onClick={() => {
                  createReaction({ reaction: item.reaction as any })
                  setComposerOpen(false)
                  setCommentsOpen(true)
                }}
                className="px-3 py-2 rounded-full bg-white border border-black/5 text-sm shadow-sm"
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            {[
              { key: 'greatIdea', label: t('greatIdea') },
              { key: 'iWillTryThis', label: t('iWillTryThis') },
              { key: 'thanksForSharing', label: t('thanksForSharing') },
            ].map((item) => (
              <button
                key={item.key}
                onClick={() => {
                  createGuidedComment({ presetKey: item.key })
                  setComposerOpen(false)
                  setCommentsOpen(true)
                }}
                className="text-left px-3 py-2 rounded-xl bg-white border border-black/5 text-sm shadow-sm"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {commentsOpen && comments.length > 0 && (
        <div className="flex flex-col gap-2 max-h-60 overflow-y-auto pr-1">
          {visibleComments.map((comment) => (
            <CommentBubble key={comment.id} comment={comment} />
          ))}

          {comments.length > 5 && (
            <Text variant="small" className="text-black/50!">
              {t('showingLatestComments', {
                count: visibleComments.length,
                total: comments.length,
              })}
            </Text>
          )}
        </div>
      )}
    </div>
  )
}

function CommentBubble({ comment }: { comment: any }) {
  const { t } = useTranslation(['common'])

  const { data: userData } = useUserProfile({
    filter: { id: comment.userId },
  })

  const user = userData?.[0]

  const { data: image } = useImages({
    params: {
      resourceId: user?.id || '',
      fileName: user?.profilePictureName || '',
      resourceType: 'userdata',
    },
  })

  return (
    <div className="flex items-end gap-2">
      <Link
        to="/profile/view/$id"
        params={{ id: comment.userId }}
        className="size-7 rounded-full bg-bright-grey overflow-hidden shrink-0"
      >
        {image?.[0]?.signedUrl ? (
          <img
            src={image[0].signedUrl}
            alt={user?.name || t('userImage')}
            className="w-full h-full object-cover"
          />
        ) : (
          <ProfilePlaceholderIcon />
        )}
      </Link>

      <div className="max-w-[80%]">
        <Text variant="small" className="text-black/40! text-xs mb-0.5 ml-2">
          {user?.name || t('user')}
        </Text>

        <div className="rounded-2xl rounded-bl-md bg-bright-grey px-3 py-2">
          <Text variant="small" className="text-black/80!">
            {comment.type === 'REACTION'
              ? reactionToEmoji(comment.reaction)
              : t(comment.presetKey || '')}
          </Text>
        </div>
      </div>
    </div>
  )
}

function reactionToEmoji(reaction?: string | null) {
  switch (reaction) {
    case 'LIKE':
      return '👍'
    case 'LOVE':
      return '❤️'
    case 'INSIGHTFUL':
      return '💡'
    case 'TRIED_IT':
      return '✅'
    case 'THANKS':
      return '🙏'
    default:
      return ''
  }
}

type ImageModerationStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'PENDING_REVIEW'
  | 'AUTO_REJECTED'
  | 'ADMIN_APPROVED'
  | 'ADMIN_REJECTED'

interface StoryImageProps {
  imageNames?: Array<string | null> | null
  title?: string | null
  answer1?: string | null
  answer2?: string | null
  answer3?: string | null
  id: string
  disableCarousel?: boolean
  emoji?: string | null
  imageModerationStatus?: ImageModerationStatus | null
}

const APPROVED_IMAGE_STATUSES: ImageModerationStatus[] = [
  'APPROVED',
  'ADMIN_APPROVED',
]

const REVIEW_IMAGE_STATUSES: ImageModerationStatus[] = [
  'PENDING',
  'PENDING_REVIEW',
]

const HIDDEN_IMAGE_STATUSES: ImageModerationStatus[] = [
  'AUTO_REJECTED',
  'ADMIN_REJECTED',
]

function ProfilePlaceholderIcon({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  const iconSize = size === 'md' ? 'size-5' : 'size-4'

  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/15 via-white to-[#009ED4]/20">
      <div className="rounded-full bg-white/80 p-1 shadow-sm">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={`${iconSize} text-primary`}
          aria-hidden="true"
        >
          <path
            d="M12 12.25c2.35 0 4.25-1.9 4.25-4.25S14.35 3.75 12 3.75 7.75 5.65 7.75 8s1.9 4.25 4.25 4.25Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M4.75 20.25c.8-3.15 3.55-5.25 7.25-5.25s6.45 2.1 7.25 5.25"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  )
}

function StoryTextSlide({
  text,
  index,
  emoji,
  uploadFailed,
}: {
  text: string
  index: number
  emoji?: string | null
  uploadFailed?: boolean
}) {
  const gradients = [
    'from-[#F9B000]/30 via-white to-[#009ED4]/25',
    'from-[#EC619F]/25 via-white to-[#F9B000]/25',
    'from-[#009ED4]/25 via-white to-[#EC619F]/20',
  ]

  return (
    <div
      className={`relative flex-[0_0_100%] aspect-square overflow-hidden bg-gradient-to-br ${gradients[index % gradients.length]
        }`}
    >
      <div className="absolute inset-0 opacity-70">
        <div className="absolute -top-16 -right-16 size-44 rounded-full bg-white/40" />
        <div className="absolute bottom-8 -left-12 size-40 rounded-full bg-white/35" />
        <div className="absolute top-1/3 left-1/2 size-28 rounded-full bg-white/30" />
      </div>

      {emoji && (
        <img
          src={`/emojis/${emoji}.svg`}
          alt={emoji}
          className="absolute top-4 right-4 size-9 z-10"
        />
      )}

      <div className="relative z-10 h-full flex flex-col justify-center p-8">
        {uploadFailed && index === 0 && (
          <div className="mb-4 w-fit rounded-full bg-white/85 px-3 py-1 text-[11px] font-medium text-black/60 shadow-sm">
            So Image is not here, but ...
          </div>
        )}

        <Text className="text-black! font-bold! text-2xl md:text-3xl leading-tight line-clamp-7">
          {text}
        </Text>
      </div>
    </div>
  )
}

export const StoryImages = ({
  imageNames,
  id,
  title,
  answer1,
  answer2,
  answer3,
  disableCarousel,
  emoji,
  imageModerationStatus,
}: StoryImageProps) => {
  const { t } = useTranslation(['common'])
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [brokenImageIndexes, setBrokenImageIndexes] = useState<number[]>([])
  const [imageRatios, setImageRatios] = useState<Record<number, number>>({})


  const imageBackgroundClass =
    'bg-gradient-to-br from-[#F9B000]/30 via-white to-[#009ED4]/25'

  const isApproved =
    !!imageModerationStatus &&
    APPROVED_IMAGE_STATUSES.includes(imageModerationStatus)

  const isWaitingReview =
    !!imageModerationStatus &&
    REVIEW_IMAGE_STATUSES.includes(imageModerationStatus)

  const isHidden =
    !!imageModerationStatus &&
    HIDDEN_IMAGE_STATUSES.includes(imageModerationStatus)

  const validImageNames = (imageNames || []).filter(
    (name): name is string => !!name,
  )

  const textSlides = [title, answer1, answer2, answer3]
    .map((value) => value?.trim())
    .filter((value): value is string => !!value)

  const shouldLoadImages = !isHidden && validImageNames.length > 0

  const hasPortraitImage = Object.values(imageRatios).some((ratio) => ratio < 1)

  const carouselAspectClass = hasPortraitImage
    ? 'aspect-[4/5]'
    : 'aspect-square'

  const slideCountForDrag = Math.max(validImageNames.length, textSlides.length)

  const [emblaRef, embla] = useEmblaCarousel({
    watchDrag: !(disableCarousel || slideCountForDrag <= 1),
  })

  const { data: images } = useImages({
    params: {
      resourceId: id,
      fileNames: shouldLoadImages ? validImageNames : [],
      resourceType: 'story',
    },
  })

  useEffect(() => {
    if (!embla) return

    const onSelect = () => {
      setSelectedIndex(embla.selectedScrollSnap())
    }

    embla.on('select', onSelect)
    onSelect()

    return () => {
      embla.off('select', onSelect)
    }
  }, [embla])

  if (isHidden) return null

  const visibleImages =
    images?.filter((_image, index) => !brokenImageIndexes.includes(index)) || []

  const imagesFinishedLoading = !shouldLoadImages || images !== undefined

  const hasNoImages = validImageNames.length === 0
  const hadImagesButFailed =
    validImageNames.length > 0 &&
    imagesFinishedLoading &&
    visibleImages.length === 0

  const shouldShowTextSlides =
    textSlides.length > 0 && (hasNoImages || hadImagesButFailed)

  const selectedRatio = imageRatios[selectedIndex]

  const currentCarouselAspectClass =
    selectedRatio && selectedRatio < 1 ? 'aspect-[4/5]' : 'aspect-square'

  if (shouldShowTextSlides) {
    return (
      <div className="relative">
        <div
          className="overflow-hidden aspect-square bg-bright-grey mb-2"
          ref={emblaRef}
        >
          <div className="flex aspect-square">
            {textSlides.map((text, index) => (
              <StoryTextSlide
                key={`${index}-${text}`}
                text={text}
                index={index}
                emoji={emoji}
                uploadFailed={hadImagesButFailed}
              />
            ))}
          </div>
        </div>

        {textSlides.length > 1 && (
          <div className="flex justify-center gap-2 mb-1">
            {textSlides.map((_text, index) => (
              <div
                key={index}
                className={`
                  size-1.5 rounded-full transition-colors
                  ${selectedIndex === index ? 'bg-black' : 'bg-[#D9D9D9]'}
                `}
              />
            ))}
          </div>
        )}
      </div>
    )
  }

  if (!shouldLoadImages) return null

  return (
    <div className="relative">
      {emoji && (
        <img
          src={`/emojis/${emoji}.svg`}
          alt={emoji}
          className="absolute top-4 right-4 size-8 z-10"
        />
      )}

      <div
        className={`overflow-hidden mb-2 transition-[height] duration-200 ${currentCarouselAspectClass}`}
        ref={emblaRef}
      >
        <div className="flex h-full items-stretch">
          {images?.map((image, index) => {
            if (brokenImageIndexes.includes(index)) return null

            const ratio = imageRatios[index]

            const slideAspectClass =
              ratio && ratio < 1 ? 'aspect-[4/5]' : 'aspect-square'

            return (
              <div
                key={index}
                className={`flex-[0_0_100%] relative flex h-full items-center justify-center ${imageBackgroundClass}`}
              >
                <img
                  src={image.signedUrl}
                  alt={title || answer1 || 'storyImage'}
                  className={`w-full h-full object-contain relative ${isWaitingReview ? 'blur-md scale-105' : ''
                    }`}
                  onLoad={(event) => {
                    const img = event.currentTarget

                    const ratio = img.naturalWidth / img.naturalHeight
                    if (Number.isFinite(ratio) && ratio > 0) {
                      setImageRatios(prev => prev[index] === ratio ? prev : { ...prev, [index]: ratio })
                    }
                  }}
                  onError={() => {
                    setBrokenImageIndexes((prev) =>
                      prev.includes(index) ? prev : [...prev, index],
                    )
                  }}
                />

                {isWaitingReview && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                    <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-black shadow">
                      {t('waitingForReview')}
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {isApproved && visibleImages.length > 1 && (
        <div className="flex justify-center gap-2 mb-1">
          {visibleImages.map((_d, index) => (
            <div
              key={index}
              className={`
                size-1.5 rounded-full transition-colors
                ${selectedIndex === index ? 'bg-black' : 'bg-[#D9D9D9]'}
              `}
            />
          ))}
        </div>
      )}
    </div>
  )
}


