import {
  Outlet,
  createFileRoute,
  redirect,
  useLocation,
} from '@tanstack/react-router'

import desktopOnboardingBg from '@/assets/images/desktop-onboarding-bg.svg'
import mobileOnboardingBg from '@/assets/images/mobile-onboarding-bg.svg'
import { StepIndicator } from '@/components/atoms/StepIndicator'

export const Route = createFileRoute('/_onboarding')({
  beforeLoad: ({ context }) => {
    if (!context.isAuthed) {
      throw redirect({
        to: '/login',
      })
    }

    if (context.onboardingCompleted) {
      throw redirect({
        to: '/',
      })
    }
  },
  component: OnboardingLayout,
})

function OnboardingLayout() {
  const location = useLocation()

  const lastSegment = location.pathname.split('/').filter(Boolean).pop() || ''

  const stepNumber = Number(lastSegment.replace('step', '')) || 0

  return (
    <div className="relative flex flex-col items-center justify-between w-full min-h-dvh pb-11 pt-24 md:pt-44">
      <img
        src={mobileOnboardingBg}
        className="md:hidden absolute inset-0 w-screen h-screen -z-10"
      />

      <img
        src={desktopOnboardingBg}
        className="max-md:hidden absolute inset-0 w-screen h-screen -z-10"
      />
      <div className="absolute top-[30px] md:top-[120px]">
        <StepIndicator currentStep={stepNumber - 1} totalSteps={6} />
      </div>

      <Outlet />
    </div>
  )
}
