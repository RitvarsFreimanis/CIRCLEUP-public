import React from 'react'
import clsx from 'clsx'

interface StepIndicatorProps {
  currentStep: number
  totalSteps: number
}

export const StepIndicator: React.FC<StepIndicatorProps> = ({
  currentStep,
  totalSteps,
}) => {
  return (
    <div className="flex gap-1 items-center">
      {Array.from({ length: totalSteps }, (_, i) => {
        const isActive = i === currentStep
        return (
          <div
            key={i}
            className={clsx(
              'h-[5px] rounded-full transition-all duration-300 bg-black',
              isActive ? 'w-9' : 'w-[5px]',
            )}
          />
        )
      })}
    </div>
  )
}
