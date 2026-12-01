import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Text } from '@/components/atoms/Text'
import { Button } from '@/components/atoms/Button'
import QuestionIcon from '@/assets/icons/question.svg?react'

export function NotFound() {
  const { t } = useTranslation('common')

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5">
      <div className="flex w-full max-w-[460px] flex-col items-center gap-6">
        <QuestionIcon className="h-20 w-20 text-primary" />
        <div className="flex flex-col items-center gap-2">
          <Text variant="h3">404</Text>
          <Text variant="body" className="text-center text-grey/70">
            {t('pageNotFound')}
          </Text>
        </div>
        <div className="flex w-full flex-col gap-3">
          <Button asChild>
            <Link to="/">{t('home')}</Link>
          </Button>
          <Button variant="secondary" onClick={() => window.history.back()}>
            {t('goBack')}
          </Button>
        </div>
      </div>
    </div>
  )
}
