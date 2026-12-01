import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'

import type { ContentNarrativeStage } from '@/types/content'

import confetti from '@/assets/images/confetti.svg'
import { Button } from '@/components/atoms/Button'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { Header } from '@/components/organisms/Header'
import { StageContent } from '@/components/organisms/StageContent'
import { useImages } from '@/hooks/useImages'
import { useSecureChallengeProgression } from '@/hooks/useChallengeProgress'
import { amplifyClient } from '@/utils/amplifyClient'
import { safeJsonParse } from '@/utils/utils'

export const Route = createFileRoute('/_authed/challenges/$id/narrative')({
  component: RouteComponent,
})

function RouteComponent() {
  const { id } = Route.useParams()
  const { currentNode, userChallengeData, country, canGoBack } =
    useChallengeRouteData()

  const { progressChallengeAsync, isLoading } = useSecureChallengeProgression({
    challengeId: id,
  })

  const {
    data: challengeData,
    isLoading: challengeLoading,
    error: challengeError,
  } = useQuery({
    queryKey: ['challenge-narrative', id],
    queryFn: async () => {
      const { data } = await amplifyClient.models.Challenge.get({ id })
      return data
    },
  })

  const currentStageIndex = userChallengeData.stage

  const handleContinue = async () => {
    try {
      await progressChallengeAsync({
        actionType: 'CONTINUE',
        actionData: undefined,
      })
    } catch (error) {
      toast.error('Failed to continue')
      console.error('Continue error:', error)
    }
  }

  const handleBack = async () => {
    try {
      await progressChallengeAsync({
        actionType: 'GO_BACK',
        actionData: undefined,
      })
    } catch (error) {
      toast.error('Failed to go back')
      console.error('Back error:', error)
    }
  }
  const narrativeStages =
    safeJsonParse<Array<ContentNarrativeStage>>(
      challengeData?.narrativeStages,
      [],
    ) ?? []

  const currentStage = narrativeStages.find(
    (st) => st.stage + 1 === currentStageIndex,
  )

  const { data: imageUrl } = useImages({
    params: {
      resourceType: 'content',
      resourceId: `Challenge/${id}/${country}`,
      fileName: currentStage?.imageName,
    },
    enabled: !!currentStage?.imageName && !!id && !!country,
  })

  if (challengeLoading) {
    return (
      <div className="flex justify-center pt-12">
        <LoadingSpinner />
      </div>
    )
  }

  if (challengeError || !challengeData) {
    return (
      <StageContent>
        <Header title="Error" className="border-x" sticky />
        <div className="flex flex-col items-center pt-12">
          <Text variant="h3" className="text-black!">
            Challenge not found
          </Text>
        </div>
      </StageContent>
    )
  }

  if (!currentStage) {
    return (
      <StageContent>
        <Header title="Error" className="border-x" sticky />
        <div className="flex flex-col items-center pt-12">
          <Text variant="h3" className="text-black!">
            Narrative not found for stage {currentStageIndex}
          </Text>
        </div>
      </StageContent>
    )
  }
  return (
    <div className="fixed inset-0 bg-challenge-gradient z-50 flex flex-col items-center px-6 md:px-10 overflow-y-auto overflow-x-hidden">
      <div className="absolute w-[200%] md:w-[120%] aspect-square bg-accent rounded-full top-1/2 left-1/2 -translate-x-1/2 translate-y-0 -z-10" />
      <img
        src={confetti}
        className="fixed inset-0 h-screen object-cover -z-20"
      />
      {imageUrl && imageUrl[0]?.signedUrl ? (
        <img src={imageUrl[0]?.signedUrl} className="w-80 mt-24" />
      ) : (
        <div className="w-80 h-80 bg-gray-200 animate-pulse rounded-xl" />
      )}
      <Text className="text-black! mb-2.5 mt-auto font-medium">
        {currentStage?.text1}
      </Text>
      <Text variant="h1" className="text-black! mb-5 text-center">
        {currentStage?.text2}
      </Text>
      <Text className="font-bold! text-primary! text-center">
        {currentStage?.text3}
      </Text>
      <Button
        onClick={handleContinue}
        variant="primary"
        disabled={isLoading}
        className="bg-primary text-white mt-auto md:mt-8 mb-8 md:mb-60 md:w-80"
      >
        {currentStage?.buttonText}
      </Button>
    </div>
  )
}
