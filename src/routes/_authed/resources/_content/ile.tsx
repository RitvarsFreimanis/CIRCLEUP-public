import { createFileRoute, useMatches } from '@tanstack/react-router'
import { generateHTML } from '@tiptap/html'
import { getAnalytics, logEvent } from 'firebase/analytics'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { IleResource } from '@/types/content'
import type { IleDomain, IleFilter } from '@/utils/ileResources'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { FullscreenIleDialog } from '@/components/organisms/FullscreenIleDialog'
import { StageContent } from '@/components/organisms/StageContent'
import { useContentIleList } from '@/hooks/useContent'
import { useDocument } from '@/hooks/useDocument'
import { useFreshTiptapContent } from '@/hooks/useFreshTiptapContent'
import { useImages } from '@/hooks/useImages'
import { translateCategory } from '@/utils/categoryTranslation'
import { getIleDomains, ILE_DOMAINS, matchesIleFilter, parseIleIntro } from '@/utils/ileResources'
import { tiptapExtensions } from '@/utils/tiptapConfig'

export const Route = createFileRoute('/_authed/resources/_content/ile')({
  component: RouteComponent,
})

const filters: IleFilter[] = ['All', ...ILE_DOMAINS, 'General']

function RouteComponent() {
  const { t } = useTranslation(['resources', 'households', 'experience'])
  const [{ context }] = useMatches()
  const country = context.userCountry || ''
  const resources = useContentIleList({ country, enabled: !!country })
  const intro = useDocument('ile-page-intro', country)
  const freshIntro = useFreshTiptapContent(parseIleIntro(intro.data?.content))
  const [activeIle, setActiveIle] = useState<IleResource | null>(null)
  const [filter, setFilter] = useState<IleFilter>('All')
  const items = (resources.data ?? []).map((ile) => ({ ile, domains: getIleDomains(ile) }))
  const visible = items.filter(({ domains }) => matchesIleFilter(domains, filter))
  const introHtml = freshIntro && typeof freshIntro === 'object'
    ? generateHTML(freshIntro, tiptapExtensions)
    : ''

  function openIle(ile: IleResource) {
    setActiveIle(ile)
    try {
      logEvent(getAnalytics(), 'resource_ile_open')
    } catch (error) {
      console.debug('ILE analytics unavailable:', error)
    }
  }

  return (
    <StageContent className="items-start gap-6 px-4 pt-4 md:px-12 md:pt-38">
      <FullscreenIleDialog
        open={!!activeIle}
        onOpenChange={(open) => { if (!open) setActiveIle(null) }}
        title={activeIle ? activeIle.headerTitle || `ILE ${activeIle.code}` : t('ileFullName')}
        url={activeIle?.iframeUrl || ''}
      />
      <header className="w-full max-w-2xl">
        {introHtml ? (
          <div className="tiptap-content [&>:last-child]:mb-0" dangerouslySetInnerHTML={{ __html: introHtml }} />
        ) : (
          <>
            <Text variant="h2" className="text-black!">{t('ileFullName')}</Text>
            <Text className="text-gray-600">{t('ileDescription')}</Text>
          </>
        )}
      </header>

      {resources.isLoading ? (
        <LoadingSpinner />
      ) : resources.isError ? (
        <div role="alert">
          <Text>{t('experience:loadError')}</Text>
          <button type="button" className="mt-2 text-sm font-semibold text-primary" onClick={() => void resources.refetch()}>
            {t('experience:retry')}
          </button>
        </div>
      ) : items.length > 0 ? (
        <div className="w-full space-y-5">
          <div role="group" aria-label={t('ileFilterLabel')} className="flex flex-wrap gap-2">
            {filters.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={filter === option}
                onClick={() => setFilter(option)}
                className={`rounded-full border px-3.5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  filter === option ? 'border-primary bg-primary text-white' : 'border-border bg-white text-primary hover:bg-primary/5'
                }`}
              >
                {option === 'All' ? t('ileFilterAll') : t(translateCategory(option))}
              </button>
            ))}
          </div>
          {visible.length ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map(({ ile, domains }) => (
                <IleCard key={ile.code} ile={ile} domains={domains} onOpen={() => openIle(ile)} />
              ))}
            </div>
          ) : (
            <Text role="status">{t('ileNoDomainResults')}</Text>
          )}
        </div>
      ) : (
        <Text>{t('noIlesAvailable')}</Text>
      )}
    </StageContent>
  )
}

function IleCard({ ile, domains, onOpen }: {
  ile: IleResource
  domains: IleDomain[]
  onOpen: () => void
}) {
  const { t } = useTranslation(['resources', 'households'])
  const title = ile.headerTitle || `ILE ${ile.code}`
  const fileName = ile.previewImagePath?.replace(/^content\/other\//, '')
  const { data: previewImages } = useImages({
    params: { resourceType: 'content', resourceId: 'other', fileName },
    enabled: !!fileName,
  })
  const previewUrl = previewImages?.[0]?.signedUrl

  return (
    <article className="relative overflow-hidden rounded-2xl border border-border bg-white shadow-sm transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-primary">
      <div className="h-40 overflow-hidden bg-gray-100">
        {previewUrl ? (
          <img src={previewUrl} alt="" loading="lazy" className="h-full w-full object-contain" />
        ) : (
          <iframe
            src={ile.iframeUrl}
            title={title}
            tabIndex={-1}
            aria-hidden="true"
            loading="lazy"
            className="pointer-events-none h-full w-full scale-[1.02]"
          />
        )}
      </div>
      <div className="space-y-2 p-4">
        <ul className="flex flex-wrap gap-1.5">
          {(domains.length ? domains : ['General']).map((domain) => (
            <li key={domain} className="rounded-full bg-teal-50 px-2 py-1 text-xs font-semibold text-primary">
              {t(translateCategory(domain))}
            </li>
          ))}
        </ul>
        <Text variant="h4" className="text-black!">{title}</Text>
        <button
          type="button"
          aria-label={`${t('openSimulation')} ${title}`}
          onClick={onOpen}
          className="text-sm font-semibold text-primary after:absolute after:inset-0 focus-visible:outline-none"
        >
          {t('openSimulation')}
        </button>
      </div>
    </article>
  )
}
