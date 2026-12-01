import { translations } from './translations'
import type { CookieConsentConfig } from 'vanilla-cookieconsent'
import type { CookieLanguage } from './types'

export function getCookieConsentConfig(
  language: CookieLanguage,
): CookieConsentConfig {
  return {
    guiOptions: {
      consentModal: {
        layout: 'cloud',
        position: 'bottom center',
        equalWeightButtons: true,
        flipButtons: false,
      },
      preferencesModal: {
        layout: 'box',
        position: 'right',
        equalWeightButtons: true,
        flipButtons: false,
      },
    },

    categories: {
      necessary: {
        enabled: true,
        readOnly: true,
      },
      functional: {
        enabled: true,
        readOnly: false,
        autoClear: {
          cookies: [{ name: 'selectedCountry' }, { name: 'i18nextLng' }],
          reloadPage: false,
        },
      },
      analytics: {
        enabled: false,
        readOnly: false,
      },
    },

    cookie: {
      name: 'cc_cookie',
      expiresAfterDays: 182,
      sameSite: 'Lax',
    },

    language: {
      default: language,
      autoDetect: undefined,
      translations,
    },
  }
}
