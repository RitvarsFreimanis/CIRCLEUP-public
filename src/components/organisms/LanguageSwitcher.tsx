import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../atoms/Icon'
import { Text } from '../atoms/Text'
import type { IconName } from '../atoms/Icon'
import type {CookieLanguage} from '@/lib/cookieconsent';
import { countryToLanguage } from '@/i18n/config'
import {
  
  updateCookieConsentLanguage
} from '@/lib/cookieconsent'

const LANGUAGE_OPTIONS = [
  { country: 'gb', label: 'EN', flag: 'gb' as IconName },
  { country: 'lv', label: 'LV', flag: 'lv' as IconName },
  { country: 'no', label: 'NO', flag: 'no' as IconName },
  { country: 'de', label: 'DE', flag: 'de' as IconName },
]

const STORAGE_KEY = 'selectedCountry'

export function LanguageSwitcher() {
  const { i18n } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)

  const getCurrentCountry = () => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored && LANGUAGE_OPTIONS.find((opt) => opt.country === stored)) {
      return stored
    }
    const currentLang = i18n.language
    const country =
      Object.entries(countryToLanguage).find(
        ([_, lang]) => lang === currentLang,
      )?.[0] || 'gb'
    return country
  }

  const currentCountry = getCurrentCountry()
  const currentOption =
    LANGUAGE_OPTIONS.find((opt) => opt.country === currentCountry) ||
    LANGUAGE_OPTIONS[0]

  const handleLanguageChange = (country: string) => {
    const language = countryToLanguage[country] || 'en'
    i18n.changeLanguage(language)
    localStorage.setItem(STORAGE_KEY, country)
    updateCookieConsentLanguage(language as CookieLanguage)
    setIsOpen(false)
    window.location.reload()
  }

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1 bg-background shadow-3 p-[3px] pr-2 rounded-full hover:shadow-4 transition-shadow"
        aria-label="Select language"
      >
        <Icon name={currentOption.flag} size={28} className="rounded-full" />
        <Text variant="small" className="text-black mx-1">
          {currentOption.label}
        </Text>
        <Icon name="chevronDown" size={16} />
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute top-full right-0 mt-2 bg-background shadow-4 rounded-lg overflow-hidden z-50 min-w-[120px]">
            {LANGUAGE_OPTIONS.map((option) => (
              <button
                key={option.country}
                onClick={() => handleLanguageChange(option.country)}
                className={`w-full flex items-center gap-2 px-3 py-2 hover:bg-gray-100 transition-colors ${
                  option.country === currentCountry ? 'bg-gray-50' : ''
                }`}
              >
                <Icon name={option.flag} size={24} />
                <Text
                  variant="small"
                  className={
                    option.country === currentCountry
                      ? 'font-bold'
                      : 'font-normal'
                  }
                >
                  {option.label}
                </Text>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
