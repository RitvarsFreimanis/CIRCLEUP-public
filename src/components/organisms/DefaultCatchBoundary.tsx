import {
  Link,
  rootRouteId,
  useLocation,
  useMatch,
  useRouter,
} from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { Text } from '@/components/atoms/Text'
import { Button } from '@/components/atoms/Button'
import ExclamationIcon from '@/assets/icons/exclamation.svg?react'

export function DefaultCatchBoundary({ error }: ErrorComponentProps) {
  const { t } = useTranslation('common')
  const router = useRouter()
  const location = useLocation()
  const isRoot = useMatch({
    strict: false,
    select: (state) => state.id === rootRouteId,
  })

  console.error(error)

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5">
      <div className="flex w-full max-w-[460px] flex-col items-center gap-6">
        <ExclamationIcon className="h-20 w-20" />
        <div className="flex flex-col items-center gap-2">
          <Text variant="h3">{t('error')}</Text>
          <Text variant="body" className="text-center text-grey/70">
            {t('errorDescription')}
          </Text>
          <Text
            variant="small"
            className="mt-1 text-center font-mono text-grey/50"
          >
            {error.message}
          </Text>
          <Text variant="small" className="text-center font-mono text-grey/40">
            {location.pathname}
          </Text>
        </div>
        <div className="flex w-full flex-col gap-3">
          <Button onClick={() => router.invalidate()}>{t('tryAgain')}</Button>
          {isRoot ? (
            <Button variant="secondary" asChild>
              <Link to="/">{t('home')}</Link>
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => window.history.back()}>
              {t('goBack')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
