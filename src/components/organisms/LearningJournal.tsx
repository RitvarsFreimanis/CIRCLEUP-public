import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { getUrl } from 'aws-amplify/storage'
import { useTranslation } from 'react-i18next'
import {
  ArrowRight,
  BookOpen,
  Clock3,
  Leaf,
  Package,
  Search,
  Shirt,
  Sparkles,
  Zap,
} from 'lucide-react'
import { AccountMenu } from '@/components/organisms/AccountMenu'
import { useAppContext } from '@/hooks/useAppContext'
import { useLearningJournal } from '@/hooks/useLearningJournal'
import type { JournalEntry } from '@/utils/learningJournal'

const styles: Record<string, { color: string; icon: typeof Leaf }> = {
  Food: { color: 'from-[#dce8be] to-[#f1f5df]', icon: Leaf },
  Packaging: { color: 'from-[#f1d7b8] to-[#fff1de]', icon: Package },
  Textile: { color: 'from-[#e2d4ec] to-[#f6effa]', icon: Shirt },
  Electronics: { color: 'from-[#c9dfe8] to-[#eef6f7]', icon: Zap },
}
function Cover({ entry, large }: { entry: JournalEntry; large?: boolean }) {
  const [failed, setFailed] = useState(false)
  const image = entry.image
  const query = useQuery({
    queryKey: ['journal-cover', image],
    enabled: !!image,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      if (!image) return null
      return /^https?:\/\//.test(image)
        ? image
        : (await getUrl({ path: image })).url.toString()
    },
  })
  const style = styles[entry.categories[0]] || styles.Food
  const Icon = style.icon
  return (
    <div
      className={`relative isolate flex overflow-hidden bg-gradient-to-br ${style.color} ${large ? 'min-h-56 h-full' : 'aspect-[16/10]'}`}
    >
      {query.data && !failed ? (
        <img
          src={query.data}
          alt=""
          loading={large ? 'eager' : 'lazy'}
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <>
          <div className="absolute -right-8 -top-8 size-56 rounded-full border-[28px] border-white/35" />
          <div className="absolute -bottom-16 -left-12 size-64 rounded-full border border-white/60" />
          <Icon className="m-auto size-24 rotate-[-12deg] stroke-[1] text-[#294e3d]/75" />
        </>
      )}
      <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium text-[#294e3d]">
        <BookOpen className="size-3.5" />
        <Minutes minutes={entry.minutes} />
      </span>
    </div>
  )
}
function Minutes({ minutes }: { minutes: number }) {
  const { t } = useTranslation('experience')
  return <>{t('journal.minutes', { count: minutes })}</>
}
function ArticleCard({
  entry,
  featured,
}: {
  entry: JournalEntry
  featured?: boolean
}) {
  const { t } = useTranslation('experience')
  return (
    <Link
      to="/resources/learning/$category/$challengeId/$articleCode"
      params={{
        category: entry.challenge.category || 'all',
        challengeId: entry.challenge.id,
        articleCode: entry.code,
      }}
      className={`group overflow-hidden rounded-3xl border border-[#e5e7df] bg-white text-left transition-shadow hover:shadow-lg ${featured ? 'grid sm:grid-cols-2' : 'flex flex-col'}`}
    >
      <Cover entry={entry} large={featured} />
      <div
        className={`flex flex-1 flex-col ${featured ? 'p-6 md:p-8' : 'p-5'}`}
      >
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#657b46]">
          {t(`journal.${entry.relevance}`)}
        </p>
        <h2
          className={`mt-3 font-serif leading-tight text-[#243e30] ${featured ? 'text-3xl md:text-4xl' : 'text-xl'}`}
        >
          {entry.title}
        </h2>
        {entry.excerpt && (
          <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-gray-500">
            {entry.excerpt}
          </p>
        )}
        <p className="mt-4 line-clamp-2 text-xs text-gray-500">
          {entry.challenge.title}
        </p>
        <span className="mt-5 flex items-center justify-between gap-3 text-sm font-semibold text-primary">
          {t('journal.read')}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  )
}
export function LearningJournal({
  initialCategory = 'all',
  challengeId,
}: {
  initialCategory?: string
  challengeId?: string
}) {
  const { t } = useTranslation('experience')
  const { userId, userCountry } = useAppContext()
  const query = useLearningJournal(userId, userCountry || '')
  const [category, setCategory] = useState(initialCategory)
  const [search, setSearch] = useState('')
  const [forYou, setForYou] = useState(false)
  const entries = useMemo(
    () =>
      (query.data || []).filter(
        (entry) =>
          (!challengeId ||
            entry.challenges.some((c) => c.id === challengeId)) &&
          (category === 'all' || entry.categories.includes(category)) &&
          (!forYou ||
            entry.relevance === 'current' ||
            entry.relevance === 'active') &&
          `${entry.title} ${entry.excerpt} ${entry.challenges.map((c) => c.title).join(' ')}`
            .toLocaleLowerCase()
            .includes(search.toLocaleLowerCase().trim()),
      ),
    [query.data, category, forYou, search, challengeId],
  )
  const featured = entries[0]
  return (
    <main className="min-h-full bg-[#f8f7f2] px-4 pb-8 pt-6 md:px-8 md:pt-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-7 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#6c8053]">
              {t('journal.kicker')}
            </p>
            <h1 className="mt-3 font-serif text-4xl leading-tight text-[#243e30] md:text-5xl">
              {t('journal.title')}
            </h1>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-gray-500">
              {t('journal.intro')}
            </p>
          </div>
          <AccountMenu />
        </header>
        <div className="mb-5 flex flex-col gap-3">
          <label className="flex items-center gap-3 rounded-2xl border border-[#e5e7df] bg-white px-4 py-3">
            <Search className="size-4 text-gray-400" />
            <span className="sr-only">{t('journal.search')}</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('journal.search')}
              className="min-w-0 w-full bg-transparent text-sm outline-none"
            />
          </label>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={t('journal.filter')}
          >
            {['all', 'Food', 'Packaging', 'Textile', 'Electronics'].map(
              (value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={category === value}
                  onClick={() => setCategory(value)}
                  className={`rounded-full border px-3.5 py-2 text-xs font-semibold ${category === value ? 'border-[#294e3d] bg-[#294e3d] text-white' : 'border-[#e5e7df] bg-white text-gray-600'}`}
                >
                  {t(`domains.${value}`)}
                </button>
              ),
            )}
            <button
              type="button"
              aria-pressed={forYou}
              onClick={() => setForYou(!forYou)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold ${forYou ? 'border-[#c5d490] bg-[#edf2d4] text-[#294e3d]' : 'border-[#e5e7df] bg-white text-gray-600'}`}
            >
              <Sparkles className="size-3.5" />
              {t('journal.forYou')}
            </button>
          </div>
        </div>
        {challengeId && (
          <Link
            to="/resources/learning"
            className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-primary"
          >
            {t('journal.allArticles')}
            <ArrowRight className="size-4" />
          </Link>
        )}
        {query.isPending && (
          <div role="status" className="grid gap-4 sm:grid-cols-2">
            <span className="sr-only">{t('loading')}</span>
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-3xl bg-[#eceee4]"
              />
            ))}
          </div>
        )}
        {query.isError && (
          <div role="alert" className="rounded-2xl bg-white p-6">
            <p>{t('loadError')}</p>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="mt-3 font-semibold text-primary"
            >
              {t('retry')}
            </button>
          </div>
        )}
        {featured && <ArticleCard entry={featured} featured />}
        {entries.length > 1 && (
          <>
            <div className="mb-4 mt-8 flex items-center gap-2 text-sm font-semibold text-[#294e3d]">
              <Clock3 className="size-4" />
              {t('journal.more')}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {entries.slice(1).map((entry) => (
                <ArticleCard key={entry.key} entry={entry} />
              ))}
            </div>
          </>
        )}
        {query.data && !entries.length && (
          <div className="rounded-3xl border border-dashed border-gray-300 p-8 text-center">
            <BookOpen className="mx-auto mb-3 size-9 text-[#6c8053]" />
            <h2 className="font-semibold text-gray-900">
              {t('journal.empty')}
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              {t('journal.emptyBody')}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setCategory('all')
                setForYou(false)
              }}
              className="mt-4 text-sm font-semibold text-primary"
            >
              {t('journal.clear')}
            </button>
          </div>
        )}
      </div>
    </main>
  )
}
