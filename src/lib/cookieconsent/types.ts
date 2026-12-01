export type CookieLanguage = 'en' | 'de' | 'no' | 'lv'

export interface CookieConsentOptions {
  language: CookieLanguage
}

export interface ConsentState {
  necessary: boolean
  functional: boolean
  analytics: boolean
}
