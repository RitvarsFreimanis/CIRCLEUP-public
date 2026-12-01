import { createContext, useContext } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { Button } from '@/components/atoms/Button'

interface FlowState { stageBlocked: boolean; checkingStage: boolean }
const Context = createContext<FlowState>({ stageBlocked: false, checkingStage: false })
export function ChallengeFlowProvider({ value, children }: { value: FlowState; children: ReactNode }) {
  return <Context.Provider value={value}>{children}</Context.Provider>
}
export function ChallengeContinueButton({ disabled, ...props }: ComponentProps<typeof Button>) {
  const flow = useContext(Context)
  return <Button {...props} disabled={disabled || flow.stageBlocked || flow.checkingStage} />
}
