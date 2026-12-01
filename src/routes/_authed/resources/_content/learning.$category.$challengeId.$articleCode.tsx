import { Link, createFileRoute, useMatches } from '@tanstack/react-router'
import { generateHTML } from '@tiptap/html'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, BookOpen } from 'lucide-react'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { useContentByType } from '@/hooks/useContent'
import { useFreshTiptapContent } from '@/hooks/useFreshTiptapContent'
import { tiptapExtensions } from '@/utils/tiptapConfig'
import { FishingHook } from '@/components/organisms/FishingHook'
import { AccountMenu } from '@/components/organisms/AccountMenu'

export const Route = createFileRoute(
  '/_authed/resources/_content/learning/$category/$challengeId/$articleCode',
)({ component: RouteComponent })
function RouteComponent() {
  const { t } = useTranslation(['experience', 'resources'])
  const { articleCode, category, challengeId } = Route.useParams()
  const country = useMatches()[0]?.context.userCountry || ''
  const query = useContentByType({
    type: 'article',
    code: articleCode,
    country,
    enabled: !!country,
  })
  const article = query.data?.block_data.data as
    | {
        resourceTitle?: string
        headerTitle?: string
        content?: Parameters<typeof generateHTML>[0]
      }
    | undefined
  const fresh = useFreshTiptapContent(article?.content ?? null)
  return (
    <main className="min-h-full bg-[#f8f7f2] px-4 pb-10 pt-6 md:px-8 md:pt-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 flex items-center justify-between gap-3">
          <Link
            to="/resources/learning/$category/$challengeId"
            params={{ category, challengeId }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary"
          >
            <ArrowLeft className="size-4" />
            {t('experience:resources.learning')}
          </Link>
          <AccountMenu />
        </header>
        {query.isLoading && (
          <div role="status" className="flex justify-center py-10">
            <LoadingSpinner />
          </div>
        )}
        {(query.isError || (!query.isLoading && !article)) && (
          <div role="alert" className="rounded-3xl bg-white p-6">
            <p>{t('experience:loadError')}</p>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="mt-3 font-semibold text-primary"
            >
              {t('experience:retry')}
            </button>
          </div>
        )}
        {article && (
          <article>
            <p className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#6c8053]">
              <BookOpen className="size-4" />
              {t('experience:journal.kicker')}
            </p>
            <h1 className="mb-8 font-serif text-3xl leading-tight text-[#243e30] md:text-5xl">
              {article.resourceTitle ||
                article.headerTitle ||
                t('resources:article')}
            </h1>
            {article.content && (
              <div
                className="tiptap-content rounded-3xl bg-white p-5 text-gray-700 md:p-8 [&_p]:leading-relaxed [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-2xl"
                dangerouslySetInnerHTML={{
                  __html: generateHTML(
                    fresh ?? article.content,
                    tiptapExtensions,
                  ),
                }}
              />
            )}
            <Link
              to="/resources/learning"
              className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-primary"
            >
              <ArrowLeft className="size-4" />
              {t('experience:journal.allArticles')}
            </Link>
          </article>
        )}
      </div>
      <FishingHook />
    </main>
  )
}
