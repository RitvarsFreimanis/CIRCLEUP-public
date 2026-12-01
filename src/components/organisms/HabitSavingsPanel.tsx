import { HabitCheckInMemberships } from './HabitCheckInMemberships'
import { HabitCheckInSelect } from '@/components/organisms/HabitCheckInSelect'
import type { HabitCheckInChoice } from '@/components/organisms/HabitCheckInSelect'
import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Text } from '@/components/atoms/Text'
import { Button } from '@/components/atoms/Button'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { LcaProductForm } from '@/components/organisms/LcaProductForm'
import {
  useHabitSavingsContext,
  useSaveHabitSavings,
} from '@/hooks/useHabitSavings'
import type {
  SavingsContext,
  SavingsContextInput,
  SavingsReport,
} from '@/hooks/useHabitSavings'
import { formatCo2Savings } from '@/utils/profileDashboard'

export function SavingsRows({
  report,
}: {
  report: Pick<SavingsReport, 'entries' | 'status'> & { occurredAt?: string }
}) {
  const { t, i18n } = useTranslation('experience')
  const co2 = (value: number) =>
    Math.abs(value) > 999
      ? formatCo2Savings(value, i18n.resolvedLanguage)
      : `${new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 3 }).format(value)} kg`
  return (
    <div className="rounded-2xl border border-teal-100 bg-teal-50/60 p-4 text-sm">
      {report.occurredAt && (
        <time className="text-xs text-gray-500" dateTime={report.occurredAt}>
          {new Intl.DateTimeFormat(i18n.resolvedLanguage, {
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(new Date(report.occurredAt))}
        </time>
      )}
      {report.status === 'UNREPORTED' ? (
        <Text as="p" className="mt-2">
          {t('unifiedLca.needLca')}
        </Text>
      ) : report.status === 'NONE' ? (
        <Text as="p" className="mt-2">
          {t('habitSavings.noSavingsRecorded')}
        </Text>
      ) : (
        <>
          <ul className="mt-2 space-y-2">
            {report.entries.map((entry) => (
              <li key={entry.id} className="flex justify-between gap-3">
                <Text as="span">
                  {entry.waste_type}
                  {entry.domain && (
                    <Text
                      as="span"
                      variant="small"
                      className="block text-xs text-primary"
                    >
                      {t(`habitSavings.domains.${entry.domain}`, {
                        defaultValue: entry.domain,
                      })}
                    </Text>
                  )}
                  <Text as="span" className="block text-xs text-gray-500">
                    {t('habitRefresh.amount', {
                      amount:
                        `${new Intl.NumberFormat(i18n.resolvedLanguage).format(entry.amount)} ${entry.unit || ''}`.trim(),
                    })}
                  </Text>
                </Text>
                <Text as="span" className="shrink-0">
                  {co2(entry.co2)} CO₂
                </Text>
              </li>
            ))}
          </ul>
          <Text
            as="p"
            className="mt-3 border-t border-teal-100 pt-3 font-semibold text-primary"
          >
            {co2(report.entries.reduce((sum, entry) => sum + entry.co2, 0))} CO₂
          </Text>
        </>
      )}
    </div>
  )
}

export function HabitSavingsPanel({
  context,
  onConfirm,
  onSaved,
  onBusyChange,
  onChangesChange,
}: {
  context: SavingsContext
  onConfirm?: (report: SavingsReport) => Promise<void>
  onSaved?: () => void
  onBusyChange?: (busy: boolean) => void
  onChangesChange?: (changed: boolean) => void
}) {
  const { t } = useTranslation(['experience', 'common'])
  const { report } = context
  const [domain] = useState(
    context.forcedDomain ||
      report.domain ||
      (context.challenges.length === 1 ? context.challenges[0].domain : '') ||
      context.templates[0]?.domain ||
      '',
  )
  const [editing, setEditing] = useState(report.status === 'UNREPORTED')
  const [draftVersion, setDraftVersion] = useState(report.version)
  const [draft, setDraft] = useState<any[]>(report.entries)
  const [seed, setSeed] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const [formBusy, setFormBusy] = useState(false)
  const [membershipBusy, setMembershipBusy] = useState(false)
  const save = useSaveHabitSavings()
  const busy = save.isPending || confirming || formBusy || membershipBusy
  const template =
    context.templates.find((item) => item.domain === domain) ||
    context.templates[0]
  const previous = context.previous[0]
  useEffect(() => {
    onBusyChange?.(busy)
  }, [busy, onBusyChange])
  useEffect(
    () => () => {
      onBusyChange?.(false)
    },
    [onBusyChange],
  )
  const confirm = async (saved: SavingsReport) => {
    if (!onConfirm) return
    setConfirming(true)
    try {
      await onConfirm(saved)
    } finally {
      setConfirming(false)
    }
  }
  const persist = async (entries: any[], status: string) => {
    const saved = await save.mutateAsync({
      checkInId: report.id,
      domain,
      entries,
      status,
      expectedVersion: draftVersion,
    })
    setEditing(false)
    onChangesChange?.(false)
    toast.success(t('habitSavings.saved'))
    onSaved?.()
    await confirm(saved)
  }
  return (
    <section className="w-full space-y-5">
      <div>
        <Text as="h2" className="text-lg font-bold text-primary">
          {context.habitTitle}
        </Text>
        <Text as="p" className="mt-2 text-sm text-gray-600">
          {t('habitSavings.explanation')}
        </Text>
      </div>
      {context.challenges.length > 0 && (
        <div className="rounded-2xl bg-gray-50 p-4 text-sm">
          <Text as="p" className="font-semibold">
            {t('habitRefresh.linkedChallenges')}
          </Text>
          <div className="mt-2 flex flex-wrap gap-2">
            {context.challenges.map((challenge) => (
              <Link
                key={challenge.id}
                to="/challenges/$id/dashboard/impact"
                params={{ id: challenge.id }}
                className="text-primary underline"
              >
                {challenge.title}
              </Link>
            ))}
          </div>
          <Text as="p" className="mt-2 text-xs text-gray-500">
            {t('habitSavings.sharedNote')}
          </Text>
        </div>
      )}
      {!!context.memberships?.length && (
        <HabitCheckInMemberships
          memberships={context.memberships}
          checkInId={report.id}
          reportVersion={report.version}
          onBusyChange={setMembershipBusy}
          disabled={busy}
        />
      )}
      {report.status !== 'UNREPORTED' && <SavingsRows report={report} />}
      {context.locked && (
        <Text
          as="p"
          role="status"
          className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900"
        >
          {t('habitSavings.locked')}
        </Text>
      )}
      {!editing && !context.locked && (
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => {
            setDraft(report.entries)
            setDraftVersion(report.version)
            setSeed(seed + 1)
            setEditing(true)
          }}
        >
          {t('habitSavings.edit')}
        </Button>
      )}
      {editing && !context.locked && (
        <>
          {previous && (
            <div className="space-y-3 rounded-2xl border p-4">
              <Text as="h3" className="text-sm font-semibold">
                {t('habitSavings.previous')}
              </Text>
              <SavingsRows report={previous} />
              <Button
                type="button"
                variant="secondary"
                disabled={
                  busy ||
                  previous.status !== 'REPORTED' ||
                  !previous.entries.length
                }
                className="w-full whitespace-normal"
                onClick={() => {
                  setDraft(
                    previous.entries.map((entry) => ({
                      ...entry,
                      id: crypto.randomUUID(),
                      options: { ...entry.options },
                    })),
                  )
                  setSeed(seed + 1)
                  onChangesChange?.(true)
                }}
              >
                {t('habitSavings.same')}
              </Button>
              <Text as="p" className="text-xs text-gray-500">
                {t('habitSavings.reviewCopy')}
              </Text>
            </div>
          )}
          {template ? (
            <LcaProductForm
              key={`${report.id}:${seed}`}
              data={template}
              templates={context.templates}
              defaultDomain={domain}
              initialEntries={draft}
              disabled={busy}
              allowUnchanged={draft.length > 0}
              onSubmittingChange={setFormBusy}
              onChangesChange={onChangesChange}
              onSaveEntries={(entries) => persist(entries, 'REPORTED')}
            />
          ) : (
            <Text as="p" role="alert">
              {t('habitSavings.unavailable')}
            </Text>
          )}
          <Button
            type="button"
            variant="secondary"
            disabled={busy || !template}
            className="w-full"
            onClick={() => {
              void persist([], 'NONE').catch((error) =>
                toast.error(error.message),
              )
            }}
          >
            {t('habitSavings.noSavings')}
          </Button>
        </>
      )}
      {!editing && onConfirm && (
        <Button
          type="button"
          disabled={busy || report.status === 'UNREPORTED'}
          className="w-full"
          onClick={() => {
            void confirm(report).catch((error) => toast.error(error.message))
          }}
        >
          {busy ? t('common:loading') : t('habitSavings.useReport')}
        </Button>
      )}
    </section>
  )
}

export function HabitSavingsDialog({
  input,
  onClose,
}: {
  input: SavingsContextInput | null
  onClose: () => void
}) {
  if (!input) return null
  return (
    <HabitSavingsDialogSession
      key={JSON.stringify(input)}
      input={input}
      onClose={onClose}
    />
  )
}

function HabitSavingsDialogSession({
  input,
  onClose,
}: {
  input: SavingsContextInput
  onClose: () => void
}) {
  const { t } = useTranslation(['experience', 'common'])
  const [selectedId, setSelectedId] = useState(input.checkInId || '')
  const query = useHabitSavingsContext(
    selectedId ? { checkInId: selectedId } : input,
  )
  const [choices, setChoices] = useState<HabitCheckInChoice[]>([])
  useEffect(() => {
    if (query.data?.checkIns) setChoices(query.data.checkIns)
  }, [query.data?.checkIns])
  const [busy, setBusy] = useState(false)
  return (
    <Dialog
      open={!!input}
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[90dvh] overflow-y-auto bg-white"
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault()
        }}
        onPointerDownOutside={(event) => {
          if (busy) event.preventDefault()
        }}
      >
        <DialogTitle>{t('habitSavings.title')}</DialogTitle>
        <HabitCheckInSelect
          checkIns={query.data?.checkIns || choices}
          selectedId={selectedId || query.data?.report.id || ''}
          disabled={busy || query.isFetching}
          onChange={setSelectedId}
        />
        {query.isPending && (
          <Text as="p" role="status">
            {t('common:loading')}
          </Text>
        )}
        {query.isError && (
          <div role="alert">
            <Text as="p">{t('habitSavings.loadFailed')}</Text>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                void query.refetch()
              }}
            >
              {t('common:retry')}
            </Button>
          </div>
        )}
        {!query.isPending && !query.isError && !query.data && (
          <Text>{t('habitSavings.noCheckIn')}</Text>
        )}
        {query.data && (
          <HabitSavingsPanel
            key={query.data.report.id}
            context={query.data}
            onBusyChange={setBusy}
          />
        )}
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={onClose}
        >
          {t('common:close')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
