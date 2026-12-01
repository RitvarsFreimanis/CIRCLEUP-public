import { useMatches, useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { Schema } from 'amplify/data/resource'
import {
  useChallengeImages,
  useCompletedChallenges,
} from '@/hooks/useChallengeProgress'
import { useUserGroups } from '@/hooks/useGroups'
import { useStories } from '@/hooks/useStories'
import { amplifyClient } from '@/utils/amplifyClient'
import { getAnalytics, logEvent } from 'firebase/analytics'

export type StoryCategory = NonNullable<Schema['Story']['type']['category']>

export const STORY_CATEGORIES: Array<StoryCategory> = [
  'Textile',
  'Food',
  'Packaging',
  'Electronics',
  'General',
]

export function useNewPostForm(
  dialogOpen: boolean,
  setDialogOpen: (open: boolean) => void,
  prefilledChallengeId?: string,
) {
  const { t } = useTranslation(['forms', 'common'])
  const navigate = useNavigate()
  const context = useMatches()[0].context

  const [previewUrls, setPreviewUrls] = useState<Array<string>>([])
  const [images, setImages] = useState<Array<File>>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [caption, setCaption] = useState('')
  const [emoji, setEmoji] = useState<string | null>(null)
  const [answer1, setAnswer1] = useState('')
  const [answer2, setAnswer2] = useState('')
  const [answer3, setAnswer3] = useState('')
  const [category, setCategory] = useState<StoryCategory | null>(null)
  const [relatedChallenge, setRelatedChallenge] = useState<string | null>(
    prefilledChallengeId ?? null,
  )
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [selectedGroups, setSelectedGroups] = useState<{
    global: boolean
    groups: Array<string>
  }>({ global: true, groups: [] })
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false)
  const [challengeDialogOpen, setChallengeDialogOpen] = useState(false)
  const [isLoadingImages, setIsLoadingImages] = useState(false)
  const [loadedChallengeId, setLoadedChallengeId] = useState<string | null>(
    null,
  )
  const [challengeImageCount, setChallengeImageCount] = useState(0)

  const { createStoryAsync, isCreating } = useStories({ enabled: false })
  const cache = useQueryClient()
  const publishing = useRef(false)
  const [isPublishing, setIsPublishing] = useState(false)
  const { data } = useUserGroups()
  const allGroups = data?.allGroups

  const { data: completedChallenges, isLoading: challengesLoading } =
    useCompletedChallenges(context.userId, dialogOpen)

  const { data: challengeImages } = useChallengeImages(
    context.userId,
    relatedChallenge,
    !!relatedChallenge,
  )

  useEffect(() => {
    if (prefilledChallengeId && dialogOpen) {
      const challenge = completedChallenges?.find(
        (c) => c.challengeId === prefilledChallengeId,
      )
      if (challenge) {
        setCategory(challenge.category as StoryCategory)
        setRelatedChallenge(prefilledChallengeId)
      }
    }
  }, [prefilledChallengeId, completedChallenges, dialogOpen])

  useEffect(() => {
    if (relatedChallenge !== loadedChallengeId && loadedChallengeId !== null) {
      setLoadedChallengeId(null)
      previewUrls.forEach((url) => {
        if (url.startsWith('blob:')) URL.revokeObjectURL(url)
      })
      setImages([])
      setPreviewUrls([])
      setChallengeImageCount(0)
    }
  }, [relatedChallenge, loadedChallengeId, previewUrls])

  useEffect(() => {
    if (
      challengeImages &&
      challengeImages.length > 0 &&
      relatedChallenge &&
      loadedChallengeId !== relatedChallenge
    ) {
      setIsLoadingImages(true)
      Promise.all(
        challengeImages.map(async (img) => {
          const response = await fetch(img.url)
          const blob = await response.blob()
          const file = new File([blob], img.fileName, { type: blob.type })
          return { file, url: img.url }
        }),
      )
        .then((results) => {
          setImages((prev) => [...results.map((r) => r.file), ...prev])
          setPreviewUrls((prev) => [...results.map((r) => r.url), ...prev])
          setChallengeImageCount(results.length)
          setLoadedChallengeId(relatedChallenge)
          setIsLoadingImages(false)
        })
        .catch((error) => {
          console.error('Error loading challenge images:', error)
          toast.error(t('forms:errorLoadingImages'))
          setIsLoadingImages(false)
        })
    }
  }, [challengeImages, relatedChallenge, loadedChallengeId, t])

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files) {
      const newFiles = Array.from(files)
      setImages((prev) => [...prev, ...newFiles])
      setPreviewUrls((prev) => [
        ...prev,
        ...newFiles.map((f) => URL.createObjectURL(f)),
      ])
    }
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (e.target) e.target.value = ''
  }

  const handleRemoveImage = (index: number) => {
    if (index < challengeImageCount) setChallengeImageCount((prev) => prev - 1)
    setImages((prev) => prev.filter((_, i) => i !== index))
    setPreviewUrls((prev) => {
      if (prev[index].startsWith('blob:')) URL.revokeObjectURL(prev[index])
      return prev.filter((_, i) => i !== index)
    })
  }

  const handleContinue = () => {
    if (step === 1 && category) setStep(2)
    else if (step === 2) setStep(3)
  }

  const handleDismiss = () => {
    setDialogOpen(false)
    previewUrls.forEach((url) => {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url)
    })
    setImages([])
    setPreviewUrls([])
    setCategory(null)
    setCaption('')
    setEmoji(null)
    setAnswer1('')
    setAnswer2('')
    setAnswer3('')
    setRelatedChallenge(null)
    setLoadedChallengeId(null)
    setChallengeImageCount(0)
    setStep(1)
  }

  const handlePublish = async () => {
    if (publishing.current || !category) return
    if (!selectedGroups.global && selectedGroups.groups.length === 0) {
      toast.error(t('forms:selectDestination'))
      return
    }
    publishing.current = true
    setIsPublishing(true)
    try {
      // Wait for actual publication before dismissing the composer or clearing a prompt.
      await createStoryAsync({
        owner: context.userId,
        title: caption,
        category,
        emoji: emoji ?? undefined,
        answer1: answer1 || undefined,
        answer2: answer2 || undefined,
        answer3: answer3 || undefined,
        imageFiles: images.length > 0 ? images : undefined,
        country: context.userCountry,
        challengeId: relatedChallenge ?? undefined,
        isGlobal: selectedGroups.global,
        groupIds: selectedGroups.groups,
      })
    } catch {
      // useStories reports the save error; retain the user's draft for retry.
      publishing.current = false
      setIsPublishing(false)
      return
    }
    try {
      logEvent(getAnalytics(), 'story_publish_submitted', {
        category,
        source: prefilledChallengeId ? 'challenge_story_prompt' : 'story_modal',
        has_images: images.length > 0,
        environment: import.meta.env.MODE,
        app_version: 'gen2',
      })
    } catch {
      /* Analytics cannot prevent successful publication. */
    }
    if (relatedChallenge) {
      try {
        const state = await amplifyClient.models.UserChallengeData.get({
          userId: context.userId,
          challengeId: relatedChallenge,
        })
        if (state.errors?.length) throw new Error(state.errors[0].message)
        if (state.data?.pendingStoryPrompt) {
          // Use the existing authorized server action, not a direct owner write.
          const result = await amplifyClient.mutations.progressChallenge({
            challengeId: relatedChallenge,
            actionType: 'SKIP_STORY_PROMPT',
            actionData: '{}',
            country: context.userCountry,
          })
          if (result.errors?.length || !result.data?.success)
            throw new Error(
              result.data?.error || 'Could not close story prompt',
            )
        }
      } catch (error) {
        console.error('Story published; prompt refresh failed:', error)
      }
    }
    await Promise.all([
      cache.invalidateQueries({ queryKey: ['challenge-panel'] }),
      cache.invalidateQueries({ queryKey: ['stories'] }),
    ])
    toast.success(t('forms:storyPublished'))
    handleDismiss()
    publishing.current = false
    setIsPublishing(false)
    if (prefilledChallengeId) void navigate({ to: '/challenges' })
  }

  const getGridLayout = (count: number) => {
    if (count < 1) return 'grid-cols-1'
    if (count < 4) return 'grid-cols-2'
    if (count < 9) return 'grid-cols-3'
    return 'grid-cols-4'
  }

  return {
    caption,
    setCaption,
    emoji,
    setEmoji,
    answer1,
    setAnswer1,
    answer2,
    setAnswer2,
    answer3,
    setAnswer3,
    category,
    setCategory,
    relatedChallenge,
    setRelatedChallenge,
    step,
    setStep,
    selectedGroups,
    setSelectedGroups,
    previewUrls,
    images,
    fileInputRef,
    isLoadingImages,
    categoryDialogOpen,
    setCategoryDialogOpen,
    challengeDialogOpen,
    setChallengeDialogOpen,
    completedChallenges,
    challengesLoading,
    allGroups,
    gridLayout: getGridLayout(previewUrls.length),
    handleImageChange,
    handleRemoveImage,
    handleContinue,
    handleDismiss,
    handlePublish,
    isPublishing: isPublishing || isCreating,
  }
}
