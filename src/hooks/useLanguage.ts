import { useMatches } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

export function useLanguage() {
  const { i18n } = useTranslation()
  const matches = useMatches()

  return {
    currentLanguage: i18n.language,
  }
}
