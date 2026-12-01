import { createFileRoute } from '@tanstack/react-router'
import { updateUserAttributes } from 'aws-amplify/auth'
import { useTranslation } from 'react-i18next'

import onboardingAllDone1 from '@/assets/images/onboarding-all-done-1.svg'
import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'

export const Route = createFileRoute('/_onboarding/onboarding/step6')({
  component: OnboardingStep6,
})

function OnboardingStep6() {
  const { t } = useTranslation('onboarding')

  const handleCompleteAndGo = async (target: string) => {
    await updateUserAttributes({
      userAttributes: {
        'custom:onboardingCompleted': 'true',
      },
    })
    window.location.href = target
  }

  return (
    <>
      <Text variant="h1" className="text-center text-black!">
        {t('step6.title')}
      </Text>
      <div className="flex flex-col md:flex-row gap-6 w-full px-4 md:mb-60 md:justify-center">
        <div className="shadow-7 bg-white flex flex-col items-center gap-4 md:gap-6 py-4 md:py-6 px-8 rounded-2xl w-full md:max-w-[350px]">
          <img src={onboardingAllDone1} className="w-[180px] aspect-square" />

          <Button className="w-full" onClick={() => handleCompleteAndGo('/')}>
            {t('step6.seeOthers')}
          </Button>
        </div>
        <div className="shadow-7 bg-white flex flex-col items-center gap-4 md:gap-6 py-4 md:py-6 px-8 rounded-2xl w-full md:max-w-[350px]">
          <img src={onboardingAllDone1} className="w-[180px] aspect-square" />

          <Button
            className="w-full"
            onClick={() => handleCompleteAndGo('/challenges')}
          >
            {t('step6.pickChallenge')}
          </Button>
        </div>
      </div>
    </>
  )
}
