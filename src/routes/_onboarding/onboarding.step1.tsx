import { Link, createFileRoute } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import desktopOnboardingStep1 from '@/assets/images/desktop-onboarding-step-1.svg'
import mobileOnboardingStep1 from '@/assets/images/mobile-onboarding-step-1.svg'
import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'

export const Route = createFileRoute('/_onboarding/onboarding/step1')({
  component: OnboardingStep1,
})

function OnboardingStep1() {
  const { t } = useTranslation(['auth', 'common'])

  return (
    <>
      <Text variant="h1" className="text-center text-black!">
        {t('auth:joinTheMovement')}
      </Text>
      <img
        src={mobileOnboardingStep1}
        className="md:hidden absolute inset-0 top-10 w-screen h-screen -z-10"
      />
      <img
        src={desktopOnboardingStep1}
        className="max-md:hidden absolute inset-0 top-10 w-screen h-screen -z-10"
      />

      <Link
        to="/onboarding/step2"
        viewTransition={{ types: ['slide-right'] }}
        className="bottom-11 w-full px-11 flex justify-center"
      >
        <Button className="md:w-72">{t('common:continue')}</Button>
      </Link>
    </>
  )
}
