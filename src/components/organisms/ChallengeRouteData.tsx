import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import type { ChallengeLoaderData } from '@/types/challengeRouteData'

const Context = createContext<ChallengeLoaderData | null>(null)
export function ChallengeRouteDataProvider({ value, children }: { value: ChallengeLoaderData; children: ReactNode }) {
  return <Context.Provider value={value}>{children}</Context.Provider>
}
export function useChallengeRouteData(): ChallengeLoaderData {
  const value = useContext(Context)
  if (!value) throw new Error('Challenge data is not available. Return to the challenge and try again.')
  return value
}
