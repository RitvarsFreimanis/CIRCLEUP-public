import { Pencil } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { TaskLcaRow, TaskLcaRequest } from '@/utils/taskLcaStatus'
export function LcaTaskStatusList({
  title,
  description,
  rows,
  pending,
  onSelect,
  onRequest,
  busy,
  loading,
  error,
  retry,
}: {
  title: string
  description?: ReactNode
  rows: TaskLcaRow[]
  pending: TaskLcaRequest[]
  onSelect: (row: TaskLcaRow) => void
  onRequest: (request: TaskLcaRequest) => void
  busy: boolean
  loading: boolean
  error: boolean
  retry: () => void
}) {
  const { t } = useTranslation(['experience', 'common'])
  const unmatched = pending.filter(
    (request) =>
      !rows.some((row) => row.requests.some((item) => item.id === request.id)),
  )
  return (
    <section
      className="w-full max-w-3xl space-y-3"
      aria-label={title || undefined}
    >
      {title && <h2 className="font-semibold text-black">{title}</h2>}
      {description}
      {loading && <p>{t('common:loading')}</p>}
      {error && (
        <button
          type="button"
          onClick={retry}
          className="text-primary underline"
        >
          {t('experience:taskLca.loadFailed')} · {t('common:retry')}
        </button>
      )}
      {!loading && !error && !rows.length && !pending.length && (
        <p className="text-sm text-gray-600">
          {t('experience:taskLca.noTasks')}
        </p>
      )}
      {rows.map((row) => (
        <div
          key={row.key}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4"
        >
          <div className="min-w-0 flex-1">
            <h3 className="font-medium text-black">{row.title}</h3>
            <p
              className={`text-sm ${row.status === 'pending' ? 'font-semibold text-amber-700' : 'text-gray-600'}`}
            >
              {t(`experience:taskLca.status.${row.status}`)}
            </p>
          </div>
          {row.status !== 'unfinished' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onSelect(row)}
              aria-label={`${t(`experience:taskLca.${row.status === 'pending' || row.status === 'unknown' ? 'answer' : 'review'}`)} — ${row.title}`}
              className="flex size-11 shrink-0 items-center justify-center rounded-full border text-primary hover:bg-gray-50 disabled:opacity-50"
            >
              <Pencil aria-hidden="true" className="size-5" />
            </button>
          )}
        </div>
      ))}
      {unmatched.map((request) => (
        <div
          key={request.id}
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-center justify-between gap-3"
        >
          <span>
            {t(
              request.context === 'completion'
                ? 'experience:taskLca.finalReflection'
                : 'experience:taskLca.unavailableTask',
            )}
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => onRequest(request)}
            aria-label={`${t('experience:taskLca.answer')} — ${t(request.context === 'completion' ? 'experience:taskLca.finalReflection' : 'experience:taskLca.unavailableTask')}`}
            className="flex size-11 shrink-0 items-center justify-center rounded-full border text-primary hover:bg-white disabled:opacity-50"
          >
            <Pencil aria-hidden="true" className="size-5" />
          </button>
        </div>
      ))}
      {rows.some((row) => row.status === 'unknown') && (
        <p className="text-xs text-gray-500">
          {t('experience:taskLca.historyNote')}
        </p>
      )}
    </section>
  )
}
