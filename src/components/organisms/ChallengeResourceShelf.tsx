import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import {
  ArrowUpRight,
  BookOpen,
  MapPin,
  NotebookPen,
  Sprout,
  Play,
} from 'lucide-react'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'
import { useAppContext } from '@/hooks/useAppContext'
import { useChallengeResources } from '@/hooks/useChallengeResources'
import { useContentByType } from '@/hooks/useContent'
import { FullscreenIleDialog } from '@/components/organisms/FullscreenIleDialog'

const card =
  'flex w-full items-center gap-4 rounded-2xl border border-gray-100 bg-white p-5 text-left shadow-sm transition-shadow hover:shadow-md'
function IleResource({ code, country }: { code: string; country: string }) {
  const { t } = useTranslation('experience')
  const [open, setOpen] = useState(false)
  const query = useContentByType({ type: 'ile', code, country })
  const data = query.data?.block_data.data as
    { headerTitle?: string; iframeUrl?: string } | undefined
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={!data?.iframeUrl}
        className={`${card} disabled:opacity-60`}
      >
        <span className="rounded-2xl bg-violet-50 p-3 text-violet-700">
          <Play className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block text-sm">
            {data?.headerTitle || t('resources.ile')}
          </strong>
          <span className="mt-1 block text-xs text-gray-500">
            {query.isError
              ? t('loadError')
              : query.isLoading
                ? t('loading')
                : t('resources.ileBody')}
          </span>
        </span>
        <ArrowUpRight className="size-4" />
      </button>
      {query.isError && (
        <button
          type="button"
          onClick={() => void query.refetch()}
          className="text-sm font-semibold text-primary"
        >
          {t('retry')}
        </button>
      )}
      <FullscreenIleDialog
        open={open}
        onOpenChange={setOpen}
        title={data?.headerTitle || t('resources.ile')}
        url={data?.iframeUrl || ''}
      />
    </>
  )
}
export function ChallengeResourceShelf() {
  const { t } = useTranslation('experience')
  const { userId } = useAppContext()
  const {
    userChallengeData: record,
    currentNode,
    country,
  } = useChallengeRouteData()
  const id = record.challengeId
  const { unlocked, isError, refetch } = useChallengeResources(
    userId,
    id,
    record,
    currentNode,
  )
  const iles = [
    ...new Set(
      unlocked
        .filter((v) => v.type === 'ile')
        .map((v) => v.code)
        .filter(Boolean),
    ),
  ]
  return (
    <section
      className="mx-auto max-w-3xl py-2"
      aria-labelledby="challenge-resources-title"
    >
      <p className="mb-2 text-xs font-bold uppercase tracking-widest text-primary">
        {t('resources.kicker')}
      </p>
      <h2
        id="challenge-resources-title"
        className="text-2xl font-bold text-gray-900"
      >
        {t('resources.title')}
      </h2>
      <p className="mb-6 mt-2 text-sm leading-relaxed text-gray-500">
        {t('resources.intro')}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/resources/utilities" className={card}>
          <span className="rounded-2xl bg-amber-50 p-3 text-amber-700">
            <NotebookPen className="size-6" />
          </span>
          <span className="flex-1">
            <strong className="block text-sm">{t('resources.notes')}</strong>
            <span className="mt-1 block text-xs text-gray-500">
              {t('resources.notesBody')}
            </span>
          </span>
          <ArrowUpRight className="size-4" />
        </Link>
        <Link
          to="/resources/learning/$category/$challengeId"
          params={{ category: 'all', challengeId: id }}
          className={card}
        >
          <span className="rounded-2xl bg-sky-50 p-3 text-sky-700">
            <BookOpen className="size-6" />
          </span>
          <span className="flex-1">
            <strong className="block text-sm">{t('resources.learning')}</strong>
            <span className="mt-1 block text-xs text-gray-500">
              {t('resources.learningBody')}
            </span>
          </span>
          <ArrowUpRight className="size-4" />
        </Link>
        {iles.map((code) => (
          <IleResource key={code} code={code} country={country} />
        ))}
        {unlocked.some((v) => v.type === 'map') && (
          <Link to="/resources/map" className={card}>
            <span className="rounded-2xl bg-teal-50 p-3 text-teal-700">
              <MapPin className="size-6" />
            </span>
            <span className="flex-1">
              <strong className="block text-sm">{t('resources.map')}</strong>
              <span className="mt-1 block text-xs text-gray-500">
                {t('resources.mapBody')}
              </span>
            </span>
            <ArrowUpRight className="size-4" />
          </Link>
        )}
        {unlocked.some((v) => v.type === 'habit_selection') && (
          <Link
            to="/resources/habits/{-$challengeId}"
            params={{ challengeId: id }}
            className={card}
          >
            <span className="rounded-2xl bg-lime-50 p-3 text-lime-800">
              <Sprout className="size-6" />
            </span>
            <span className="flex-1">
              <strong className="block text-sm">{t('resources.habits')}</strong>
              <span className="mt-1 block text-xs text-gray-500">
                {t('resources.habitsBody')}
              </span>
            </span>
            <ArrowUpRight className="size-4" />
          </Link>
        )}
      </div>
      {isError && (
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-4 text-left text-sm text-amber-700"
        >
          {t('resources.refresh')}
        </button>
      )}
      {!unlocked.length && (
        <p className="mt-6 rounded-2xl border border-dashed border-gray-200 p-5 text-sm text-gray-500">
          {t('resources.empty')}
        </p>
      )}
    </section>
  )
}
