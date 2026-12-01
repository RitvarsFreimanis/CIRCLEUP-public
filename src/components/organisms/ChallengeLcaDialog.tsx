import type { HabitSlotContext } from '@/hooks/useHabitChallengeSlots'
import { HabitChallengeSlots } from './HabitChallengeSlots'
import { ChallengeLcaHelp } from '@/components/organisms/ChallengeLcaHelp'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'
import { LcaForm } from '@/components/organisms/LcaForm'
import { TaskLcaContext } from '@/components/organisms/TaskLcaContext'
import { TutorialHabitLca } from '@/components/organisms/TutorialHabitLca'
import { useHabitSavingsContext } from '@/hooks/useHabitSavings'
import { useChallengeLcaTasks } from '@/hooks/useChallengeLcaTasks'
import { useLcaEntriesByChallenge } from '@/hooks/useLca'
import { taskLcaRows } from '@/utils/taskLcaStatus'
import { LCA_DIALOG_EVENT } from '@/utils/lcaDialog'
import type { LcaDialogSelection } from '@/utils/lcaDialog'
import { amplifyClient } from '@/utils/amplifyClient'
import { safeJsonParse } from '@/utils/utils'
import { SavingsRows } from '@/components/organisms/HabitSavingsPanel'

export function ChallengeLcaDialogHost({
  challengeId,
}: {
  challengeId: string
}) {
  const [selection, setSelection] = useState<LcaDialogSelection | null>(null)
  useEffect(() => {
    const listener = (event: Event) => {
      const next = (event as CustomEvent<LcaDialogSelection>).detail
      if (next?.challengeId === challengeId) setSelection(next)
    }
    window.addEventListener(LCA_DIALOG_EVENT, listener)
    return () => window.removeEventListener(LCA_DIALOG_EVENT, listener)
  }, [challengeId])
  return selection ? (
    <ChallengeLcaDialog
      selection={selection}
      onClose={() => setSelection(null)}
    />
  ) : null
}

export function ChallengeLcaDialog({
  selection,
  onClose,
}: {
  selection: LcaDialogSelection
  onClose: () => void
}) {
  const { t } = useTranslation(['experience', 'common'])
  const router = useRouter()
  const client = useQueryClient()
  const state = useChallengeRouteData()
  const { userChallengeData, country, outstandingLcaRequests, currentNode } =
    state
  const id = selection.challengeId
  const [busy, setBusy] = useState(false)
  const [finalSlots, setFinalSlots] = useState<HabitSlotContext | null>(null)
  useEffect(() => {
    const signal = (open: boolean) =>
      window.dispatchEvent(
        new CustomEvent('circleup:lca-editor-state', {
          detail: { challengeId: id, open },
        }),
      )
    signal(true)
    return () => {
      signal(false)
    }
  }, [id])
  const [requestId, setRequestId] = useState(selection.requestId)
  const [prepareError, setPrepareError] = useState(false)
  const tasks = useChallengeLcaTasks(
    userChallengeData.userId,
    id,
    country,
    userChallengeData.deferredLcaRequests,
    userChallengeData.lcaShownForNodes,
  )
  const rows = taskLcaRows(
    tasks.data || [],
    outstandingLcaRequests,
    userChallengeData.lcaShownForNodes,
  )
  const task =
    selection.task || rows.find((row) => row.aliases.includes(requestId || ''))
  const request = outstandingLcaRequests.find((item) => item.id === requestId)
  const shared = useHabitSavingsContext(
    { challengeId: id, lcaRequestId: requestId },
    !!requestId,
  )
  const impact = useLcaEntriesByChallenge(userChallengeData.userId, id, country)
  const [preparing, setPreparing] = useState(false)
  const prepare = async () => {
    if (!task || task.status !== 'unknown' || task.tutorial) return
    setPreparing(true)
    setPrepareError(false)
    try {
      const result = await amplifyClient.mutations.progressChallenge({
        challengeId: id,
        country,
        actionType: 'DEFER_PENDING_LCA',
        actionData: JSON.stringify({
          recordTaskLcaOnly: true,
          taskCode: task.taskCode,
          taskCountry: task.taskCountry,
          personalTaskId: task.personalTaskId,
        }),
      })
      if (result.errors?.length || !result.data?.success)
        throw new Error('Could not prepare report')
      const metadata = safeJsonParse<any>(result.data.validationResult, {})
      if (metadata.lcaRequestId) setRequestId(metadata.lcaRequestId)
      await router.invalidate()
    } catch {
      setPrepareError(true)
    } finally {
      setPreparing(false)
    }
  }
  useEffect(() => {
    if (task?.status === 'unknown' && !task.tutorial) void prepare()
  }, [task?.key])
  const snooze = () => {
    if (!requestId) return
    try {
      localStorage.setItem(
        `circleup:lca-snooze:${userChallengeData.userId}:${id}:${requestId}`,
        String(Date.now() + 4 * 60 * 60 * 1000),
      )
    } catch {}
  }
  const close = () => {
    if (!busy && !preparing) {
      snooze()
      onClose()
    }
  }
  const saved = async () => {
    snooze()
    await Promise.all(
      [
        'lcaEntriesByChallenge',
        'habit-overview',
        'challenge-lca-tasks',
        'userProfile',
      ].map((key) => client.invalidateQueries({ queryKey: [key] })),
    )
    const latest =
      request?.context === 'completion'
        ? await amplifyClient.models.UserChallengeData.get({
            userId: userChallengeData.userId,
            challengeId: id,
          })
        : null
    onClose()
    await router.invalidate()
    if (latest?.data?.pendingStoryPrompt)
      await router.navigate({
        to: '/challenges/$id/story-prompt',
        params: { id },
      })
  }
  const tutorial = task?.tutorial || shared.data?.tutorial
  const locked = !!userChallengeData.lcaFinalizedAt
  const finalHabitReview =
    request?.context === 'completion' && !!userChallengeData.habitSlots
  const currentFinalSlots = finalSlots || shared.data?.slotContext
  const finalHabitMissing =
    !!finalHabitReview &&
    !!currentFinalSlots &&
    currentFinalSlots.completed < currentFinalSlots.required
  const finalHabitPending =
    !!finalHabitReview &&
    (finalHabitMissing ||
      !!currentFinalSlots?.slots.some(
        (slot: any) => slot.report?.status === 'UNREPORTED',
      ) ||
      !!impact.data?.reports?.some((report) => report.status === 'UNREPORTED'))
  const finalHabitLoading =
    finalHabitReview && (!currentFinalSlots || impact.isPending)
  const scope = task && !tutorial ? requestId || task.aliases[0] : undefined
  const normalEntries = safeJsonParse<any[]>(
    userChallengeData.lcaResponses,
    [],
  ).filter((entry) =>
    scope ? entry.sourceRequestId === scope : !entry.sourceRequestId,
  )
  const [editing, setEditing] = useState(false)
  const recordNone = async () => {
    setBusy(true)
    try {
      const result = await amplifyClient.mutations.progressChallenge({
        challengeId: id,
        country,
        actionType: 'LCA_SUBMIT',
        actionData: JSON.stringify({
          entries: [],
          lcaRequestId: request?.id,
          reportRequestId: scope,
          generalEntriesOnly: !scope,
          saveOnly: !userChallengeData.pendingLca || !!scope,
        }),
      })
      if (result.errors?.length || !result.data?.success)
        throw new Error(result.data?.error || 'Save failed')
      await saved()
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t('experience:habitSavings.loadFailed'),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[90dvh] overflow-y-auto bg-white"
        onEscapeKeyDown={(event) => {
          if (busy || preparing) event.preventDefault()
        }}
        onPointerDownOutside={(event) => {
          if (busy || preparing) event.preventDefault()
        }}
      >
        <DialogTitle>
          {task?.title || t('experience:habitSavings.title')}
        </DialogTitle>
        <Text variant="small" className="text-primary">
          {state.challengeTitle}
        </Text>
        <ChallengeLcaHelp content={impact.data?.lcaContent} />
        {task &&
          !(
            tutorial &&
            shared.data?.needsCheckIn &&
            !task.description?.trim()
          ) && (
            <TaskLcaContext
              task={tutorial ? { ...task, tutorial: true } : task}
              pending={!!request}
            />
          )}
        {finalHabitPending && (
          <Text
            role="status"
            variant="small"
            className="rounded-xl bg-amber-50 p-3 leading-relaxed"
          >
            {t(
              finalHabitMissing
                ? 'experience:habitSlots.pendingOccurrencesBeforeFinal'
                : 'experience:habitSlots.pendingBeforeFinal',
            )}
          </Text>
        )}
        {preparing || (requestId && shared.isPending) || tasks.isPending ? (
          <Text>{t('common:loading')}</Text>
        ) : prepareError || shared.isError ? (
          <div role="alert">
            <Text>{t('experience:habitSavings.loadFailed')}</Text>
            <Button
              type="button"
              onClick={() => {
                if (prepareError) void prepare()
                else void shared.refetch()
              }}
            >
              {t('common:retry')}
            </Button>
          </div>
        ) : task?.status === 'unfinished' && !tutorial ? (
          <>
            <Text>{t('experience:unifiedLca.needTask')}</Text>
            <Link
              to="/challenges/$id/dashboard/tasks/$code"
              params={{ id, code: task.taskCode || '' }}
              className="text-primary underline"
            >
              {task.title}
            </Link>
          </>
        ) : tutorial ? (
          shared.data ? (
            <TutorialHabitLca
              context={shared.data}
              challengeId={id}
              requestId={requestId}
              pending={!!request && request.context === 'task'}
              onBusyChange={setBusy}
            />
          ) : (
            <Text>{t('experience:unifiedLca.needHabit')}</Text>
          )
        ) : (
          <>
            {finalHabitReview && (
              <HabitChallengeSlots
                challengeId={id}
                onBusyChange={setBusy}
                onProgressChange={setFinalSlots}
              />
            )}
            {request?.context === 'completion' &&
              !finalHabitReview &&
              impact.data?.reports?.map((report) => (
                <SavingsRows
                  key={report.id}
                  report={{
                    ...report,
                    status: report.status === 'NONE' ? 'NONE' : 'REPORTED',
                  }}
                />
              ))}
            {locked && <Text>{t('experience:habitSavings.locked')}</Text>}
            <Text variant="small" className="leading-relaxed">
              {t('experience:unifiedLca.multiDomain')}
            </Text>
            {(normalEntries.length > 0 || task?.status === 'responded') &&
            !editing ? (
              <>
                <SavingsRows
                  report={{
                    entries: normalEntries,
                    status: normalEntries.length ? 'REPORTED' : 'NONE',
                  }}
                />
                {!locked && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setEditing(true)}
                  >
                    {t('experience:habitSavings.edit')}
                  </Button>
                )}
                {request && (
                  <Button
                    type="button"
                    disabled={
                      busy || locked || finalHabitPending || finalHabitLoading
                    }
                    onClick={() => setEditing(true)}
                  >
                    {t('experience:unifiedLca.confirmReview')}
                  </Button>
                )}
              </>
            ) : (
              <>
                <LcaForm
                  key={scope || 'general'}
                  challengeId={id}
                  currentNode={currentNode}
                  userChallengeData={userChallengeData}
                  reportRequestId={scope}
                  generalEntriesOnly={!scope}
                  lcaRequestId={request?.id}
                  saveOnly={!userChallengeData.pendingLca || !!scope}
                  disabled={locked || finalHabitPending || finalHabitLoading}
                  onSubmittingChange={setBusy}
                  onSave={saved}
                />
                {!locked && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy || finalHabitPending || finalHabitLoading}
                    onClick={() => {
                      void recordNone()
                    }}
                  >
                    {t('experience:habitSavings.noSavings')}
                  </Button>
                )}
              </>
            )}
          </>
        )}
        {tutorial &&
          shared.data?.linked &&
          request?.context === 'completion' &&
          shared.data?.report?.status !== 'UNREPORTED' && (
            <Button
              type="button"
              disabled={busy || finalHabitPending || finalHabitLoading}
              onClick={() => {
                const report = shared.data?.report
                if (!report) return
                setBusy(true)
                void amplifyClient.mutations
                  .progressChallenge({
                    challengeId: id,
                    country,
                    actionType: 'LCA_SUBMIT',
                    actionData: JSON.stringify({
                      lcaRequestId: request.id,
                      habitCheckInId: report.id,
                      habitSavingsVersion: report.version,
                    }),
                  })
                  .then(async (result) => {
                    if (result.errors?.length || !result.data?.success)
                      throw new Error(result.data?.error || 'Save failed')
                    await saved()
                  })
                  .catch((error) => toast.error(error.message))
                  .finally(() => setBusy(false))
              }}
            >
              {t('experience:unifiedLca.confirmReview')}
            </Button>
          )}
        <Button
          type="button"
          variant="secondary"
          disabled={busy || preparing}
          onClick={close}
        >
          {t('common:close')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
