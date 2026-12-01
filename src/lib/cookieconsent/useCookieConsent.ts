import { useCallback, useEffect, useState } from 'react'
import * as CookieConsent from 'vanilla-cookieconsent'
import type { ConsentState } from './types'

export function useCookieConsent() {
  const [consent, setConsent] = useState<ConsentState>({
    necessary: true,
    functional: false,
    analytics: false,
  })

  useEffect(() => {
    const updateConsent = () => {
      setConsent({
        necessary: true,
        functional: CookieConsent.acceptedCategory('functional'),
        analytics: CookieConsent.acceptedCategory('analytics'),
      })
    }

    updateConsent()

    window.addEventListener('cc:onConsent', updateConsent)
    window.addEventListener('cc:onChange', updateConsent)

    return () => {
      window.removeEventListener('cc:onConsent', updateConsent)
      window.removeEventListener('cc:onChange', updateConsent)
    }
  }, [])

  const showPreferences = useCallback(() => {
    CookieConsent.showPreferences()
  }, [])

  const acceptAll = useCallback(() => {
    CookieConsent.acceptCategory('all')
  }, [])

  const rejectAll = useCallback(() => {
    CookieConsent.acceptCategory([])
  }, [])

  return {
    consent,
    showPreferences,
    acceptAll,
    rejectAll,
    acceptedCategory: CookieConsent.acceptedCategory,
  }
}
