import { HabitChallengeSlots } from './HabitChallengeSlots'
import { HabitCheckInSelect } from '@/components/organisms/HabitCheckInSelect'
import { useCallback, useEffect, useState } from 'react'
import { Link, useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  useHabitSavingsContext,
  useSelectTutorialCheckIn,
} from '@/hooks/useHabitSavings'
import type { SavingsContext } from '@/hooks/useHabitSavings'
import {
  HabitSavingsPanel,
  SavingsRows,
} from '@/components/organisms/HabitSavingsPanel'
import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'

function LegacyTutorialHabitLca({
  context,
  challengeId,
  requestId,
  pending,
  onBusyChange,
}: {
  context: SavingsContext
  challengeId: string
  requestId?: string
  pending: boolean
  onBusyChange?: (busy: boolean) => void
}) {
  const { t } = useTranslation(['experience', 'common'])
  const router = useRouter()
  const select = useSelectTutorialCheckIn()
  const [choosing, setChoosing] = useState(
    !context.linked && !context.selectionLocked,
  )
  const [pickedId, setPickedId] = useState(
    context.linked || context.selectionLocked
      ? context.report?.id || ''
      : context.checkIns?.length === 1
        ? context.checkIns[0].id
        : '',
  )
  useEffect(() => {
    if (choosing && !pickedId && context.checkIns?.length === 1)
      setPickedId(context.checkIns[0].id)
  }, [choosing, pickedId, context.checkIns])
  const [panelBusy, setPanelBusy] = useState(false)
  const checkInId = choosing
    ? pickedId
    : context.linked || context.selectionLocked
      ? context.report?.id || ''
      : pickedId
  const report = useHabitSavingsContext({ checkInId }, !!checkInId)
  const busy = select.isPending || panelBusy
  const reportBusy = useCallback((value: boolean) => setPanelBusy(value), [])
  useEffect(() => {
    onBusyChange?.(busy)
    return () => onBusyChange?.(false)
  }, [busy, onBusyChange])
  const confirm = async () => {
    if (!requestId || !report.data?.report) return
    try {
      await select.mutateAsync({
        challengeId,
        requestId,
        checkInId,
        expectedVersion: report.data.report.version,
        expectedCheckInId: context.linkedCheckInId,
      })
      setChoosing(false)
      toast.success(t('experience:unifiedLca.selectionSaved'))
      await router.invalidate()
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t('experience:habitSavings.loadFailed'),
      )
    }
  }
  return (
    <section className="w-full space-y-4">
      {context.needsCheckIn ? (
        <>
          <Text
            as="h2"
            variant="ui-label"
            className="font-semibold text-primary"
          >
            {context.habitTitle}
          </Text>
          <Text as="p">{t('experience:unifiedLca.needHabit')}</Text>
          <Link
            to="/resources/habits/{-$challengeId}"
            params={{ challengeId }}
            className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm text-white"
          >
            {t('experience:unifiedLca.openHabit')}
          </Link>
        </>
      ) : (
        <>
          {choosing && !context.selectionLocked ? (
            <>
              <Text
                as="h2"
                variant="ui-label"
                className="font-semibold text-primary"
              >
                {context.habitTitle}
              </Text>
              <Text variant="small">
                {t(
                  context.checkIns?.length === 1
                    ? 'experience:unifiedLca.singleOccurrence'
                    : 'experience:unifiedLca.selectOccurrence',
                )}
              </Text>
              {(context.checkIns?.length || 0) > 1 && (
                <HabitCheckInSelect
                  checkIns={context.checkIns || []}
                  selectedId={pickedId}
                  forceVisible
                  placeholder={t('experience:unifiedLca.chooseOccurrence')}
                  disabled={busy || report.isFetching}
                  onChange={setPickedId}
                />
              )}
              {report.data?.report && (
                <SavingsRows report={report.data.report} />
              )}
              <Button
                type="button"
                disabled={
                  !pickedId || !report.data || report.isFetching || busy
                }
                onClick={() => {
                  void confirm()
                }}
              >
                {t('experience:unifiedLca.confirmOccurrence')}
              </Button>
              {context.linked && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => setChoosing(false)}
                >
                  {t('common:cancel')}
                </Button>
              )}
            </>
          ) : (
            <>
              <Text
                variant="small"
                className="rounded-xl bg-teal-50 p-3 leading-relaxed"
              >
                {t('experience:unifiedLca.tutorialNote')}
              </Text>
              {report.data?.report && (
                <HabitSavingsPanel
                  key={checkInId}
                  context={report.data}
                  onConfirm={
                    pending && context.linked && requestId
                      ? async (saved) => {
                          await select.mutateAsync({
                            challengeId,
                            requestId,
                            checkInId: saved.id,
                            expectedVersion: saved.version,
                            expectedCheckInId: context.linkedCheckInId,
                          })
                          await router.invalidate()
                        }
                      : undefined
                  }
                  onBusyChange={reportBusy}
                />
              )}
              {!context.selectionLocked && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    setPickedId(context.report?.id || '')
                    setChoosing(true)
                  }}
                >
                  {t('experience:unifiedLca.changeOccurrence')}
                </Button>
              )}
            </>
          )}
          {checkInId && report.isPending && <Text>{t('common:loading')}</Text>}
          {report.isError && (
            <div role="alert">
              <Text>{t('experience:habitSavings.loadFailed')}</Text>
              <Button
                type="button"
                onClick={() => {
                  void report.refetch()
                }}
              >
                {t('common:retry')}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  )
}

export function TutorialHabitLca(
  props: Parameters<typeof LegacyTutorialHabitLca>[0],
) {
  return props.context.slotContext && !props.context.slotContext.legacy ? (
    <HabitChallengeSlots
      challengeId={props.challengeId}
      context={props.context.slotContext}
      onBusyChange={props.onBusyChange}
    />
  ) : (
    <LegacyTutorialHabitLca {...props} />
  )
}
