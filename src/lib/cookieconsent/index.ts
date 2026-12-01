import * as CookieConsent from 'vanilla-cookieconsent'
import 'vanilla-cookieconsent/dist/cookieconsent.css'
import './styles.css'
import { getCookieConsentConfig } from './config'
import type { CookieConsentOptions, CookieLanguage } from './types'

let isInitialized = false

export async function initCookieConsent(
  options: CookieConsentOptions,
): Promise<void> {
  if (isInitialized) {
    return
  }

  const config = getCookieConsentConfig(options.language)
  await CookieConsent.run(config)
  isInitialized = true
}

export function updateCookieConsentLanguage(language: CookieLanguage): void {
  if (!isInitialized) {
    return
  }

  CookieConsent.setLanguage(language)
}

export function showCookiePreferences(): void {
  CookieConsent.showPreferences()
}

export function acceptedCategory(category: string): boolean {
  return CookieConsent.acceptedCategory(category)
}

export { useCookieConsent } from './useCookieConsent'
export type {
  CookieConsentOptions,
  CookieLanguage,
  ConsentState,
} from './types'
