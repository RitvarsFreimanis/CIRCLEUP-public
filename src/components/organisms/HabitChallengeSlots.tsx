import { useCallback, useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Check, Circle, Leaf, CalendarDays } from 'lucide-react'
import { toast } from 'sonner'
import { Text } from '@/components/atoms/Text'
import { Button } from '@/components/atoms/Button'
import {
  useHabitChallengeSlots,
  useUpdateHabitChallengeSlot,
} from '@/hooks/useHabitChallengeSlots'
import type { HabitSlotContext } from '@/hooks/useHabitChallengeSlots'
import { useHabitSavingsContext } from '@/hooks/useHabitSavings'
import { HabitSavingsPanel, SavingsRows } from './HabitSavingsPanel'
import { HabitCheckInSelect } from './HabitCheckInSelect'
import { formatCo2Savings } from '@/utils/profileDashboard'

export function HabitChallengeSlots({
  challengeId,
  context: initial,
  onBusyChange,
  onProgressChange,
}: {
  challengeId: string
  context?: HabitSlotContext
  onBusyChange?: (busy: boolean) => void
  onProgressChange?: (context: HabitSlotContext) => void
}) {
  const { t, i18n } = useTranslation(['experience', 'common'])
  const query = useHabitChallengeSlots(challengeId, !initial)
  const context = initial || query.data
  useEffect(() => {
    if (context) onProgressChange?.(context)
  }, [context, onProgressChange])
  const update = useUpdateHabitChallengeSlot()
  const [editorId, setEditorId] = useState('')
  const [slotIndex, setSlotIndex] = useState<number | null>(null)
  const [pickedId, setPickedId] = useState('')
  const [draftVersion, setDraftVersion] = useState<number | null>(null)
  const [panelBusy, setPanelBusy] = useState(false)
  const selected = useHabitSavingsContext(
    { checkInId: editorId || pickedId },
    !!(editorId || pickedId),
  )
  const busy = update.isPending || panelBusy
  const reportBusy = useCallback((value: boolean) => setPanelBusy(value), [])
  useEffect(() => {
    onBusyChange?.(busy)
    return () => onBusyChange?.(false)
  }, [busy, onBusyChange])
  const persist = async (index: number, id: string | null) => {
    if (!context) return
    try {
      await update.mutateAsync({
        challengeId,
        slotIndex: index,
        checkInId: id,
        expectedVersion:
          slotIndex === index && draftVersion !== null
            ? draftVersion
            : context.version,
        ...(id && selected.data?.report.id === id
          ? { expectedReportVersion: selected.data.report.version }
          : {}),
      })
      setSlotIndex(null)
      setPickedId('')
      toast.success(t('experience:habitSlots.updated'))
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t('experience:habitSavings.loadFailed'),
      )
    }
  }
  if (!context)
    return (
      <div
        role={query.isError ? 'alert' : 'status'}
        className="rounded-2xl bg-white p-4"
      >
        <Text>
          {t(
            query.isError
              ? 'experience:habitSavings.loadFailed'
              : 'common:loading',
          )}
        </Text>
        {query.isError && (
          <Button
            type="button"
            onClick={() => {
              void query.refetch()
            }}
          >
            {t('common:retry')}
          </Button>
        )}
      </div>
    )
  if (context.legacy) return null
  if (editorId)
    return (
      <section className="space-y-4">
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => setEditorId('')}
        >
          {t('experience:habitSlots.back')}
        </Button>
        {selected.isPending ? (
          <Text>{t('common:loading')}</Text>
        ) : selected.isError ? (
          <Text role="alert">{t('experience:habitSavings.loadFailed')}</Text>
        ) : (
          selected.data?.report && (
            <HabitSavingsPanel
              key={editorId}
              context={selected.data}
              onBusyChange={reportBusy}
            />
          )
        )}
      </section>
    )
  if (slotIndex !== null) {
    const choices = context.checkIns.filter(
      (item) =>
        !context.slots.some(
          (slot) => slot.index !== slotIndex && slot.checkInId === item.id,
        ),
    )
    return (
      <section className="space-y-4">
        <Text as="h2" variant="ui-label">
          {t('experience:habitSlots.choose', { number: slotIndex + 1 })}
        </Text>
        <Text variant="small" className="leading-relaxed">
          {t('experience:habitSlots.manualHelp')}
        </Text>
        <HabitCheckInSelect
          checkIns={choices}
          selectedId={pickedId}
          forceVisible
          placeholder={t('experience:unifiedLca.chooseOccurrence')}
          disabled={busy || selected.isFetching}
          onChange={setPickedId}
        />
        {pickedId && selected.isPending && <Text>{t('common:loading')}</Text>}
        {pickedId && selected.isError && (
          <Text role="alert">{t('experience:habitSavings.loadFailed')}</Text>
        )}
        {pickedId && selected.data?.report && (
          <SavingsRows report={selected.data.report} />
        )}
        <Button
          type="button"
          disabled={
            busy ||
            !pickedId ||
            !selected.data ||
            selected.isFetching ||
            selected.isError
          }
          onClick={() => {
            void persist(slotIndex, pickedId)
          }}
        >
          {t('experience:habitSlots.include')}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => {
            setSlotIndex(null)
            setPickedId('')
          }}
        >
          {t('common:cancel')}
        </Button>
      </section>
    )
  }
  return (
    <section className="space-y-4 rounded-3xl border border-gray-100 bg-white p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <Text as="h2" variant="ui-label" className="font-semibold text-primary">
          {context.habitTitle}
        </Text>
        <Text
          variant="small"
          className="shrink-0 rounded-full bg-teal-50 px-3 py-2 font-semibold text-primary"
        >
          {t('experience:habitSlots.progress', {
            done: context.completed,
            total: context.required,
          })}
        </Text>
      </div>
      <progress
        aria-label={t('experience:habitSlots.progressLabel')}
        value={context.completed}
        max={context.required}
        className="h-2 w-full accent-teal-700"
      />
      <Text variant="small" className="leading-relaxed">
        {t('experience:habitSlots.autoHelp')}
      </Text>
      <ol className="max-h-[60dvh] space-y-3 overflow-y-auto pr-1">
        {context.slots.map((slot) => {
          const report = slot.report
          const status = !report
            ? 'empty'
            : report.status === 'UNREPORTED'
              ? 'waitingLca'
              : report.status === 'NONE'
                ? 'none'
                : 'reported'
          const co2 =
            report?.entries.reduce((sum, row) => sum + (row.co2 || 0), 0) || 0
          return (
            <li
              key={slot.index}
              className={`rounded-2xl border p-4 ${report ? 'border-teal-100 bg-teal-50/40' : 'border-dashed border-gray-200 bg-gray-50'}`}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 shrink-0 text-primary">
                  {report ? (
                    <Check className="size-5" />
                  ) : (
                    <Circle className="size-5 text-gray-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <Text variant="ui-label" className="font-semibold">
                    {t('experience:habitSlots.occurrence', {
                      number: slot.index + 1,
                    })}
                  </Text>
                  {report && (
                    <Text
                      as="p"
                      variant="small"
                      className="mt-2 flex items-center gap-1.5 text-gray-500"
                    >
                      <CalendarDays className="size-3.5 shrink-0" />
                      {new Intl.DateTimeFormat(
                        i18n.resolvedLanguage || i18n.language,
                        { dateStyle: 'medium', timeStyle: 'short' },
                      ).format(new Date(report.occurredAt))}
                    </Text>
                  )}
                  <Text as="p" variant="small" className="mt-2 leading-relaxed">
                    {t(`experience:habitSlots.status.${status}`)}
                  </Text>
                  {slot.manual && (
                    <Text
                      as="p"
                      variant="small"
                      className="mt-1 text-xs text-gray-500"
                    >
                      {t('experience:habitSlots.manual')}
                    </Text>
                  )}
                </div>
                {report && report.status !== 'UNREPORTED' && (
                  <Text
                    variant="small"
                    className="shrink-0 font-semibold text-primary"
                  >
                    <Leaf className="mb-1 size-4" />
                    {formatCo2Savings(co2, i18n.resolvedLanguage)} CO₂
                  </Text>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {report && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setEditorId(report.id)}
                  >
                    {t(
                      status === 'waitingLca'
                        ? 'experience:habitSavings.record'
                        : 'experience:habitSavings.review',
                    )}
                  </Button>
                )}
                {!context.locked &&
                  context.checkIns.some(
                    (item) =>
                      item.id !== slot.checkInId &&
                      !context.slots.some(
                        (other) =>
                          other.index !== slot.index &&
                          other.checkInId === item.id,
                      ),
                  ) && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => {
                        setSlotIndex(slot.index)
                        setDraftVersion(context.version)
                        setPickedId(slot.checkInId || '')
                      }}
                    >
                      {t(
                        report
                          ? 'experience:habitSlots.replace'
                          : 'experience:habitSlots.chooseEarlier',
                      )}
                    </Button>
                  )}
                {report && !context.locked && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => {
                      void persist(slot.index, null)
                    }}
                  >
                    {t('experience:habitSlots.remove')}
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      {!context.locked && (
        <Link
          to="/resources/habits/{-$challengeId}"
          params={{ challengeId }}
          className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white"
        >
          {t('experience:unifiedLca.openHabit')}
        </Link>
      )}
    </section>
  )
}
