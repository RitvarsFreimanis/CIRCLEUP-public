import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { amplifyClient } from '@/utils/amplifyClient'
import { LcaPopup } from '@/components/organisms/LcaPopup'

type CompletedTask = {
  taskCode?: string
  taskCountry: string
  personalTaskId?: string
  challengeId?: string
}
type Reminder = {
  challengeId: string
  requestId: string
  title: string
  country: string
}

// Called only after a newly confirmed completion, never when loading a completed
// card. A failed reflection request must not turn a successful task save into a failure.
export function useCompletedTaskLca(userId: string) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { t } = useTranslation(['common', 'experience'])
  const [retry, setRetry] = useState<CompletedTask | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reminders, setReminders] = useState<Reminder[]>([])
  const running = useRef(false)
  const record = async (input: CompletedTask) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      const ids = new Set(input.challengeId ? [input.challengeId] : [])
      if (!input.challengeId && input.personalTaskId) {
        let nextToken: string | undefined
        do {
          const result =
            await amplifyClient.models.ChallengeGroupTodoAssignment.list({
              filter: {
                userId: { eq: userId },
                personalTaskId: { eq: input.personalTaskId },
              },
              limit: 250,
              nextToken,
            })
          if (result.errors?.length) throw new Error(result.errors[0].message)
          for (const assignment of result.data) {
            const todo = await amplifyClient.models.ChallengeGroupTodo.get({
              id: assignment.todoId,
            })
            if (todo.errors?.length) throw new Error(todo.errors[0].message)
            if (todo.data) ids.add(todo.data.challengeId)
          }
          nextToken = result.nextToken || undefined
        } while (nextToken)
      }
      const queue: Reminder[] = []
      for (const challengeId of ids) {
        const result = await amplifyClient.mutations.progressChallenge({
          challengeId,
          country: input.taskCountry,
          actionType: 'DEFER_PENDING_LCA',
          actionData: JSON.stringify({
            ...input,
            recordCompletedTaskLca: true,
          }),
        })
        if (result.errors?.length) throw new Error(result.errors[0].message)
        if (!result.data?.success)
          throw new Error(result.data?.error || 'LCA reminder was not saved')
        const raw = result.data.validationResult
        const metadata = (typeof raw === 'string' ? JSON.parse(raw) : raw) as {
          showLcaPopup?: boolean
          lcaRequestId?: string
          challengeTitle?: string
        } | null
        if (
          metadata?.showLcaPopup &&
          typeof metadata.lcaRequestId === 'string'
        ) {
          try {
            localStorage.removeItem(
              `circleup:lca-snooze:${userId}:${challengeId}:${metadata.lcaRequestId}`,
            )
          } catch {
            /* Optional storage. */
          }
          // The parent challenge route displays its own popup from saved data.
          // Personal tasks opened outside that route need a local popup.
          if (
            !router.state.location.pathname.startsWith(
              `/challenges/${challengeId}/`,
            )
          ) {
            queue.push({
              challengeId,
              requestId: metadata.lcaRequestId,
              title: metadata.challengeTitle || '',
              country: input.taskCountry,
            })
          }
        }
      }
      for (const key of [
        'challenge-panel',
        'challenge-group-task-summary',
        'challenge-progress',
      ]) {
        await queryClient.invalidateQueries({ queryKey: [key] })
      }
      await router.invalidate()
      setReminders(queue)
      setRetry(null)
      setError('')
    } catch (cause) {
      console.error(
        'Task saved, but LCA reminder could not be recorded:',
        cause,
      )
      setRetry(input)
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  const reminder = reminders[0]
  const respond = async (noSavings: boolean) => {
    if (!reminder || busy) return
    setBusy(true)
    try {
      const result = await amplifyClient.mutations.progressChallenge({
        challengeId: reminder.challengeId,
        country: reminder.country,
        actionType: noSavings ? 'RESOLVE_LCA_NO_SAVINGS' : 'DEFER_PENDING_LCA',
        actionData: JSON.stringify({ lcaRequestId: reminder.requestId }),
      })
      if (result.errors?.length) throw new Error(result.errors[0].message)
      if (!result.data?.success)
        throw new Error(result.data?.error || 'Could not update reminder')
      if (!noSavings) {
        try {
          localStorage.setItem(
            `circleup:lca-snooze:${userId}:${reminder.challengeId}:${reminder.requestId}`,
            String(Date.now() + 4 * 60 * 60 * 1000),
          )
        } catch {
          /* Storage may be unavailable. */
        }
      }
      setReminders((queue) => queue.slice(1))
      await queryClient.invalidateQueries({ queryKey: ['challenge-panel'] })
      await router.invalidate()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }
  const feedback = (
    <>
      {error && (
        <div
          role="alert"
          className="w-full rounded-xl bg-amber-50 p-4 text-sm text-amber-900"
        >
          <p>{t('experience:lcaFollowup.taskSaved')}</p>
          <p>{error}</p>
          <button
            type="button"
            className="mt-2 underline"
            disabled={busy}
            onClick={() => {
              if (retry) void record(retry)
              else setError('')
            }}
          >
            {t('common:retry')}
          </button>
        </div>
      )}
      {reminder && (
        <LcaPopup
          isOpen
          challengeTitle={reminder.title}
          isBusy={busy}
          onRecordSavings={() => {
            void router.navigate({
              to: '/challenges/$id/lca',
              params: { id: reminder.challengeId },
              search: { context: 'task', lcaRequestId: reminder.requestId },
            })
          }}
          onNoSavings={undefined}
          onRemindLater={() => {
            void respond(false)
          }}
        />
      )}
    </>
  )
  return { record, feedback, busy }
}
