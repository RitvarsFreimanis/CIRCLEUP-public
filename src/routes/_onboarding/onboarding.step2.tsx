import { Link, createFileRoute } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import mobileOnboardingStep2 from '@/assets/images/mobile-onboarding-step-2.svg'
import desktopOnboardingStep2 from '@/assets/images/desktop-onboarding-step-2.svg'
import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'

export const Route = createFileRoute('/_onboarding/onboarding/step2')({
  component: OnboardingStep2,
})

function OnboardingStep2() {
  const { t } = useTranslation(['onboarding', 'common'])

  return (
    <>
      <Text variant="h1" className="text-center text-black!">
        {t('onboarding:step2.title')}
      </Text>
      <img
        src={mobileOnboardingStep2}
        className="md:hidden absolute inset-0 top-10 w-screen h-screen -z-10"
      />
      <img
        src={desktopOnboardingStep2}
        className="max-md:hidden absolute inset-0 top-10 w-screen h-screen -z-10"
      />

      <Link
        to="/onboarding/step3"
        viewTransition={{ types: ['slide-right'] }}
        className="bottom-11 w-full px-11 flex justify-center"
      >
        <Button className="md:w-72">{t('common:continue')}</Button>
      </Link>
    </>
  )
}
