import {
  createFileRoute,
  redirect,
  useMatches,
  useNavigate,
} from '@tanstack/react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { amplifyClient } from '@/utils/amplifyClient'

import TrophyIcon from '@/assets/icons/trophy.svg?react'

export const Route = createFileRoute('/_authed/challenges/$id/story-prompt')({
  loader: async ({ params, context }) => {
    const { data: userChallengeData } =
      await amplifyClient.models.UserChallengeData.get({
        userId: context.userId,
        challengeId: params.id,
      })

    if (!userChallengeData?.pendingStoryPrompt) {
      throw redirect({
        to: '/challenges',
      })
    }

    const { data: challenge } = await amplifyClient.models.Challenge.get({
      id: params.id,
    })

    return {
      challengeName: challenge?.title || 'Challenge',
      challengeId: params.id,
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['forms', 'common'])
  const navigate = useNavigate()
  const { challengeName, challengeId } = Route.useLoaderData()
  const context = useMatches()[0].context
  const queryClient = useQueryClient()
  const [isNavigating, setIsNavigating] = useState(false)

  const skipMutation = useMutation({
    mutationFn: async () => {
      const result = await amplifyClient.mutations.progressChallenge({
        challengeId: challengeId,
        actionType: 'SKIP_STORY_PROMPT',
        actionData: '{}',
        country: context.userCountry || 'LV',
      })

      if (result.errors) {
        throw new Error(result.errors[0].message)
      }

      if (!result.data?.success) {
        throw new Error(result.data?.error || 'Failed to skip story prompt')
      }

      return result.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['challenges'] })
      queryClient.invalidateQueries({
        queryKey: ['userChallengeData', challengeId],
      })
      setIsNavigating(true)
      navigate({ to: '/challenges' })
    },
    onError: (error) => {
      toast.error('Failed to skip story prompt', {
        description: error.message,
      })
    },
  })

  const handlePostStory = () => {
    const event = new CustomEvent('openStoryPost', {
      detail: { challengeId },
    })
    window.dispatchEvent(event)
  }

  return (
    <div className="flex h-full flex-col items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="flex justify-center">
          <TrophyIcon className="h-24 w-24 text-primary" />
        </div>

        <div className="space-y-2">
          <Text as="h1" variant="h2" className="font-bold">
            {t('shareYourStory')}
          </Text>
          <Text variant="body" className="text-gray-600">
            {t('shareStoryPrompt', { challenge: challengeName })}
          </Text>
        </div>

        <div className="space-y-3 pt-4">
          <Button
            onClick={handlePostStory}
            className="w-full"

            disabled={isNavigating}
          >
            {t('postStory')}
          </Button>

          <Button
            onClick={() => skipMutation.mutate()}
            variant="outline"
            className="w-full"

            disabled={skipMutation.isPending || isNavigating}
          >
            {skipMutation.isPending ? t('common:loading') : t('maybeLater')}
          </Button>
        </div>
      </div>
    </div>
  )
}
