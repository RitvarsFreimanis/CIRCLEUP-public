import { Link } from '@tanstack/react-router'
import { ChevronDown, Leaf, ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { HabitChallengeLink } from '@/utils/habitOverview'
import { uniqueImpact } from '@/utils/habitOverview'
import { formatCo2Savings } from '@/utils/profileDashboard'

export function HabitImpactSummary({ links, loading, error, retry }: {
  links: HabitChallengeLink[]
  loading: boolean
  error: boolean
  retry: () => void
}) {
  const { t, i18n } = useTranslation('experience')
  const total = uniqueImpact(links)
  const number = (value: number) =>
    new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 }).format(value)

  return (
    <details className="group rounded-3xl bg-[#294e3d] text-white">
      <summary className="flex cursor-pointer list-none items-center gap-4 p-5 md:p-6 [&::-webkit-details-marker]:hidden">
        <Leaf aria-hidden="true" className="size-8 shrink-0 text-[#d4e79d]" />
        <span className="flex-1">
          <span className="block text-sm text-[#d4e79d]">{t('habitRefresh.impact')}</span>
          <strong className="mt-1 block text-3xl">
            {loading || error ? '—' : formatCo2Savings(total, i18n.resolvedLanguage)}
            <span className="ml-2 text-sm font-normal">CO₂</span>
          </strong>
          <span className="mt-1 block text-xs text-white/80">{t('habitRefresh.impactSource')}</span>
        </span>
        <ChevronDown aria-hidden="true" className="size-5 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-white/20 p-5 md:p-6">
        {loading && <p role="status">{t('loading')}</p>}
        {error && (
          <div role="alert">
            <p>{t('loadError')}</p>
            <button type="button" onClick={retry} className="mt-2 underline">{t('retry')}</button>
          </div>
        )}
        {!loading && !error && links.filter((link) => link.entries.length).length === 0 && (
          <p className="text-sm">{t('habitRefresh.noImpact')}</p>
        )}
        {links.filter((link) => link.entries.length).map((link) => (
          <details key={link.id} className="rounded-2xl bg-white p-4 text-gray-800">
            <summary className="cursor-pointer text-sm font-semibold">
              {link.title || t('habitRefresh.unavailableChallenge')}
              <span className="mt-1 block text-primary">
                {formatCo2Savings(link.entries.reduce((sum, entry) => sum + entry.co2, 0), i18n.resolvedLanguage)} CO₂
              </span>
            </summary>
            <ul className="mt-3 divide-y divide-gray-100">
              {link.entries.map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                  <span>
                    {entry.product}
                    {entry.occurredAt && <time dateTime={entry.occurredAt} className="block text-xs text-gray-500">{new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium' }).format(new Date(entry.occurredAt))}</time>}
                    <span className="mt-1 block text-xs text-gray-500">
                      {t('habitRefresh.amount', { amount: number(entry.amount) })}
                    </span>
                  </span>
                  <strong className="whitespace-nowrap text-primary">{number(entry.co2)} kg CO₂</strong>
                </li>
              ))}
            </ul>
            {link.tasks.length > 0 && (
              <div className="mt-3 border-t pt-3">
                <p className="text-xs font-semibold">{t('habitRefresh.challengeActivities')}</p>
                <ul className="mt-2 list-inside list-disc text-xs leading-relaxed text-gray-600">
                  {link.tasks.map((task) => <li key={task.key}>{task.title}</li>)}
                </ul>
              </div>
            )}
            <p className="mt-3 text-xs text-gray-500">{t(link.entries.some(entry => entry.reportId) ? 'habitSavings.sharedNote' : 'habitRefresh.challengeAttribution')}</p>
            {link.title && link.kind !== 'habit' && <Link
              to="/challenges/$id/dashboard/impact"
              params={{ id: link.id }}
              className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary"
            >
              {t('habitRefresh.openImpact')}<ArrowUpRight aria-hidden="true" className="size-4" />
            </Link>}
          </details>
        ))}
      </div>
    </details>
  )
}
