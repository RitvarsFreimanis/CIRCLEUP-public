import {
  Link,
  Outlet,
  createFileRoute,
  useLocation,
  useMatches,
  useRouter,
} from '@tanstack/react-router'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { HabitTrackerPage } from '@/components/organisms/HabitTrackerPage'
import { Text } from '@/components/atoms/Text'
import { Icon } from '@/components/atoms/Icon'
import { useContentByType } from '@/hooks/useContent'
import { translateCategory } from '@/utils/categoryTranslation'

export const Route = createFileRoute('/_authed/resources/_content/$slug')({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['resources', 'households'])
  const router = useRouter()
  const location = useLocation()
  const pathname = location.pathname
  const matches = useMatches()
  const context = matches[0]?.context

  const parts = useMemo(() => pathname.split('/').filter(Boolean), [pathname])

  const isLearningRoute = pathname.startsWith('/resources/learning')
  const isLearningArticleRoute = isLearningRoute && parts.length >= 4

  const articleCode = useMemo(() => {
    if (!isLearningArticleRoute) return ''
    return parts[parts.length - 1] ?? ''
  }, [isLearningArticleRoute, parts])

  const { data: articleContent } = useContentByType({
    type: 'article',
    code: articleCode,
    country: context?.userCountry,
    enabled: !!context?.userCountry && !!articleCode,
  })

  const routeTitles: Array<[string, string]> = [
    ['/resources/map', t('map')],
    ['/resources/ile', t('ile')],
    ['/resources/utilities', t('utilities')],
    ['/resources/learning', t('learningMaterials')],
    ['/resources/habits', t('habitTracker')],
    ['/resources/faq', t('faq')],
  ]

  const getHeaderTitle = () => {
    if (isLearningRoute) {
      if (parts.length === 2) {
        return t('learningMaterials')
      }

      if (parts.length === 3) {
        return t(translateCategory(parts[2]))
      }

      if (articleContent?.block_data?.type === 'article') {
        return articleContent.block_data.data.code
      }
    }

    const match = routeTitles.find(([prefix]) => pathname.startsWith(prefix))
    return match?.[1] ?? ''
  }

  // This route is a leaf fallback. An Outlet alone cannot render its sibling tracker.
  // Keep the base tracker usable even if this fallback is matched during navigation.
  if (/^\/resources\/habits\/?$/.test(pathname)) return <HabitTrackerPage />
  if (isLearningRoute) return <Outlet />

  return (
    <>
      <div className="max-md:hidden z-10 bg-white flex items-center justify-between px-12.5 h-26 border-l border-b absolute top-0 w-[calc(60%-45px)]">
        <Link to="/resources/map">
          <Text
            variant="h4"
            className={
              pathname.startsWith('/resources/map')
                ? 'text-primary!'
                : 'text-border!'
            }
          >
            {t('map')}
          </Text>
        </Link>

        <Link to="/resources/habits/{-$challengeId}">
          <Text
            variant="h4"
            className={
              pathname.startsWith('/resources/habits')
                ? 'text-primary!'
                : 'text-border!'
            }
          >
            {t('habitTracker')}
          </Text>
        </Link>

        <Link to="/resources/ile">
          <Text
            variant="h4"
            className={
              pathname.startsWith('/resources/ile')
                ? 'text-primary!'
                : 'text-border!'
            }
          >
            {t('ile')}
          </Text>
        </Link>

        <Link to="/resources/utilities">
          <Text
            variant="h4"
            className={
              pathname.startsWith('/resources/utilities')
                ? 'text-primary!'
                : 'text-border!'
            }
          >
            {t('utilities')}
          </Text>
        </Link>

        <Link to="/resources/learning">
          <Text
            variant="h4"
            className={
              pathname.startsWith('/resources/learning')
                ? 'text-primary!'
                : 'text-border!'
            }
          >
            {t('learningMaterials')}
          </Text>
        </Link>
        <Link to="/resources/faq">
          <Text
            variant="h4"
            className={
              pathname.startsWith('/resources/faq')
                ? 'text-primary!'
                : 'text-border!'
            }
          >
            {t('faq')}
          </Text>
        </Link>
      </div>

      <div className="fixed z-50 w-full md:hidden py-6 flex justify-center bg-white">
        <button
          onClick={() =>
            pathname.startsWith('/resources/learning/') ||
            pathname.startsWith('/resources/habits/')
              ? window.history.back()
              : router.navigate({ to: '/resources' })
          }
          className="bg-background rounded-full p-2 shadow-3 absolute left-2.5"
        >
          <Icon name="arrowLeft" />
        </button>

        <Text variant="h4" className="text-black!">
          {getHeaderTitle()}
        </Text>
      </div>

      <div className="min-h-19 w-full md:hidden" />
      <Outlet />
    </>
  )
}
