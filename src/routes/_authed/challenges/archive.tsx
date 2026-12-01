import {
  Link,
  createFileRoute,
  useMatches,
  useRouter,
} from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { toast } from 'sonner'

import { useChallengePanelData } from '@/hooks/useChallengePanelData'
import { useExperienceClock } from '@/hooks/useExperienceClock'
import { amplifyClient } from '@/utils/amplifyClient'
import { challengeIntro } from '@/utils/challengeDomain'
import { archivedChallenges } from '@/utils/challengePanel'

export const Route = createFileRoute('/_authed/challenges/archive')({
  component: ChallengeArchive,
})

function ChallengeArchive() {
  const { t, i18n } = useTranslation(['challenges', 'common'])
  const router = useRouter()
  const { userId, userCountry } = useMatches()[0].context
  const country = userCountry || ''
  const query = useChallengePanelData(userId, country)
  const now = useExperienceClock()
  const [startingId, setStartingId] = useState<string | null>(null)
  const challenges = query.data ? archivedChallenges(query.data, now) : []
  const formatDate = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
  })

  async function startChallenge(challengeId: string) {
    if (startingId || !query.data) return
    if (!archivedChallenges(query.data).some(({ id }) => id === challengeId)) {
      void query.refetch()
      return
    }

    setStartingId(challengeId)
    try {
      const result = await amplifyClient.mutations.startChallenge({
        challengeId,
        country,
        fromArchive: true,
      })
      if (result.errors?.length || !result.data?.success) {
        throw new Error(result.data?.error || 'Could not start archived challenge')
      }
      void query.refetch()
      await router.navigate({
        to: '/challenges/$id/nodes/start',
        params: { id: challengeId },
      })
    } catch (error) {
      console.error('Could not start archived challenge:', error)
      toast.error(t('challenges:domainDashboard.startFailed'))
      void query.refetch()
    } finally {
      setStartingId(null)
    }
  }

  return (
    <main className="min-h-full bg-gradient-to-b from-[#fffde8] via-[#f6faed] to-[#f4f9f7] px-3 pb-32 pt-6 md:px-8 md:pb-12 md:pt-10">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <header>
          <Link
            to="/challenges"
            className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-primary"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t('common:back')}
          </Link>
          <h1 className="text-2xl font-bold text-black md:text-3xl">
            {t('challenges:archive.title')}
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            {t('challenges:archive.description')}
          </p>
        </header>

        {!country && (
          <p role="alert">{t('challenges:domainDashboard.noCountry')}</p>
        )}
        {country && !query.data && query.isPending && (
          <p role="status">{t('challenges:domainDashboard.loading')}</p>
        )}
        {query.isError && (
          <div role="alert" className="rounded-2xl bg-white p-4 text-sm">
            <p>{t('challenges:domainDashboard.loadFailed')}</p>
            <button
              type="button"
              className="mt-2 font-semibold text-primary"
              onClick={() => void query.refetch()}
            >
              {t('challenges:domainDashboard.retry')}
            </button>
          </div>
        )}
        {query.data && !query.isError && challenges.length === 0 && (
          <p className="rounded-2xl bg-white p-4 text-sm text-gray-600">
            {t('challenges:archive.empty')}
          </p>
        )}
        {challenges.map((challenge) => {
          const intro = challengeIntro(challenge)
          const ended = formatDate.format(new Date(challenge.endTime))
          return (
            <article
              key={challenge.id}
              className="rounded-3xl bg-white p-4 shadow-sm md:p-6"
            >
              <h2 className="text-lg font-bold text-black">{challenge.title}</h2>
              <p className="mt-1 text-xs text-gray-500">
                {t('challenges:archive.ended', { date: ended })}
              </p>
              {intro && <p className="mt-2 text-sm text-gray-600">{intro}</p>}
              <button
                type="button"
                disabled={startingId !== null}
                onClick={() => void startChallenge(challenge.id)}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {startingId === challenge.id
                  ? t('common:loading')
                  : t('challenges:domainDashboard.startChallenge')}
                <ArrowRight aria-hidden="true" className="size-4" />
              </button>
            </article>
          )
        })}
      </div>
    </main>
  )
}
