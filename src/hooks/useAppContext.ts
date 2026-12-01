import { useMatches } from '@tanstack/react-router'
import type { AppContext } from '@/routes/__root'

export function useAppContext(): AppContext {
  return useMatches()[0].context
}
