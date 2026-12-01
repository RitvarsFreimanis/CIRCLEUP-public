import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { Amplify } from 'aws-amplify'
import { fetchAuthSession, fetchUserAttributes } from 'aws-amplify/auth'
import { StrictMode, useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { useTranslation } from 'react-i18next'
import outputs from '../amplify_outputs.json'
import { CustomToaster } from './components/atoms/Toaster'
import { getLanguageFromCountry } from './i18n/config'
import {

  initCookieConsent,
  updateCookieConsentLanguage
} from './lib/cookieconsent'
import { routeTree } from './routeTree.gen'
import type { CookieLanguage } from './lib/cookieconsent';
import { initFirebase } from '@/lib/firebase'
import { getAnalytics, logEvent } from 'firebase/analytics'

import type { AppContext } from './routes/__root'
import './styles.css'

Amplify.configure({
  ...outputs,
  auth: {
    ...outputs.auth,
    unauthenticated_identities_enabled: true,
  },
})
initFirebase()

const queryClient = new QueryClient()

const getStoredCountry = (): string => {
  const stored = localStorage.getItem('selectedCountry')
  const validCountries = ['gb', 'lv', 'no', 'de']
  return stored && validCountries.includes(stored) ? stored : 'gb'
}

const router = createRouter({
  routeTree,
  context: {
    isAuthed: false,
    onboardingCompleted: false,
    token: '',
    userId: '',
    isAdmin: false,
    userCountry: getStoredCountry(),
  },
  defaultPreload: 'intent',
  scrollRestoration: true,
})

const getAnalyticsPageGroup = (path: string): string | null => {
  if (path === '/') return 'story_feed'

  // Ignored routes
  if (path.startsWith('/admin')) return null
  if (path.startsWith('/email-code')) return null
  if (path.startsWith('/onboarding')) return null
  if (path.includes('/narrative')) return null
  if (path.includes('/choose/')) return null
  if (path.includes('/settings')) return null
  if (path.includes('/edit')) return null

  if (path === '/login' || path === '/signup' || path === '/forgot-password') {
    return 'auth'
  }

  if (path === '/privacy-policy' || path === '/smartbin-instructions') {
    return 'public_info'
  }

  if (path.startsWith('/challenges')) {
    if (path.includes('/dashboard')) return 'challenge_dashboard'
    if (path.includes('/nodes/quiz')) return 'challenge_quiz'
    if (path.includes('/nodes/task')) return 'challenge_task'
    if (path.includes('/nodes/habit-selection')) {
      return 'challenge_habit_selection'
    }
    if (path.includes('/nodes/diagnostic')) return 'challenge_diagnostic'
    if (path.includes('/nodes/commitment')) return 'challenge_commitment'
    if (path.includes('/nodes/article')) return 'challenge_article'
    if (path.includes('/nodes/map')) return 'challenge_map'
    if (path.includes('/nodes/ile')) return 'challenge_ile'
    if (path.includes('/lca')) return 'challenge_lca'
    if (path.includes('/story-prompt')) return 'challenge_story_prompt'

    return 'challenges'
  }

  if (path.startsWith('/resources')) {
    if (path.includes('/learning')) return 'resources_learning'
    if (path.includes('/habits')) return 'resources_habits'
    if (path.includes('/map')) return 'resources_map'
    if (path.includes('/ile')) return 'resources_ile'
    if (path.includes('/utilities')) return 'resources_utilities'

    return 'resources'
  }

  if (path.startsWith('/profile')) {
    if (path.includes('/smartbin')) return 'profile_smartbin'
    if (path.includes('/my-tasks') || path.includes('/task/')) {
      return 'profile_tasks'
    }
    if (path.includes('/my-groups') || path.includes('/groups/')) {
      return 'profile_groups'
    }
    if (path.includes('/badges')) return 'profile_badges'
    if (path.includes('/note/')) return 'profile_notes'
    if (path.includes('/my-posts') || path.includes('/stories')) {
      return 'profile_posts'
    }
    if (path.includes('/view/')) return 'profile_view'

    return 'profile'
  }

  return 'other'
}

router.subscribe('onResolved', () => {
  const path = window.location.pathname
  const pageGroup = getAnalyticsPageGroup(path)

  if (!pageGroup) return

  const analytics = getAnalytics()

  logEvent(analytics, 'page_view', {
    page_group: pageGroup,
    page_path: path,
    page_location: window.location.href,
    page_title: document.title,
    environment: import.meta.env.MODE,
    app_version: 'gen2',
  })
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

function App() {
  const { i18n } = useTranslation()
  const [session, setSession] = useState<{
    token?: string
    userId?: string
    onboardingCompleted: boolean
    country?: string
    isAdmin: boolean
  } | null>(null)

  const [sessionLoading, setSessionLoading] = useState(true)

  useEffect(() => {
    const fetchSessionAsync = async () => {
      try {
        const s = await fetchAuthSession({ forceRefresh: false })

        if (!s.tokens) {
          setSession(null)
          return
        }

        const att = await fetchUserAttributes()

        setSession({
          token: s.tokens.accessToken.toString(),
          userId: s.userSub,
          onboardingCompleted: att['custom:onboardingCompleted'] == 'true',
          country: att['custom:country'],
          isAdmin:
            (
              s.tokens.accessToken.payload['cognito:groups'] as
              | Array<string>
              | undefined
            )?.includes('admin') || false,
        })
      } catch (error) {
        // Silently handle auth errors (e.g., "No federated jwt" after account deletion)
        console.debug('Auth session fetch failed:', error)
        setSession(null)
      } finally {
        setSessionLoading(false)
      }
    }

    fetchSessionAsync()
  }, [])

  useEffect(() => {
    const language = session?.country
      ? getLanguageFromCountry(session.country)
      : getLanguageFromCountry(getStoredCountry())
    i18n.changeLanguage(language)
    initCookieConsent({ language: language as CookieLanguage })
  }, [session?.country, i18n])

  useEffect(() => {
    const language = session?.country
      ? getLanguageFromCountry(session.country)
      : getLanguageFromCountry(getStoredCountry())
    updateCookieConsentLanguage(language as CookieLanguage)
  }, [session?.country])

  if (sessionLoading) return

  const authState: AppContext = {
    isAuthed: !!session?.token,
    token: session?.token || '',
    userId: session?.userId || '',
    userCountry: session?.country || getStoredCountry(),
    onboardingCompleted: session?.onboardingCompleted || false,
    isAdmin: session?.isAdmin || false,
  }

  return <RouterProvider router={router} context={authState} />
}

const rootElement = document.getElementById('app')
if (rootElement && !rootElement.innerHTML) {
  ReactDOM.createRoot(rootElement).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
        <CustomToaster />
      </QueryClientProvider>
    </StrictMode>,
  )
}
