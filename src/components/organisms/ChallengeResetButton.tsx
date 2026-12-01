import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import type { Schema } from 'amplify/data/resource'
import { useAppContext } from '@/hooks/useAppContext'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import { clearChallengeReminderCooldown } from '@/utils/challengeFlow'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'

export function ChallengeResetButton({ challengeId }: { challengeId: string }) {
  const { userId, isAdmin } = useAppContext()
  const { t } = useTranslation(['challenges', 'common'])
  const router = useRouter()
  const cache = useQueryClient()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!isAdmin) return null

  const reset = async () => {
    if (busy || !isAdmin) return
    setBusy(true)
    try {
      const tasks = await listAll<Schema['UserTaskProgress']['type']>(amplifyClient.models.UserTaskProgress.list, {
        filter: { userId: { eq: userId }, challengeId: { eq: challengeId } },
      })
      // Delete tasks first, so a partial error can be retried while the challenge still exists.
      for (const task of tasks) {
        if (task.userId !== userId || task.challengeId !== challengeId) continue
        const result = await amplifyClient.models.UserTaskProgress.delete({
          userId, challengeId, taskCode: task.taskCode, taskCountry: task.taskCountry,
        })
        if (result.errors?.length) throw new Error(result.errors[0].message)
      }
      const result = await amplifyClient.models.UserChallengeData.delete({ userId, challengeId })
      if (result.errors?.length) throw new Error(result.errors[0].message)
      clearChallengeReminderCooldown(userId, challengeId)
      // Remove stale loader/query snapshots before the challenge can be started again.
      await cache.invalidateQueries()
      setOpen(false)
      toast.success(t('challenges:challengeRestarted'))
      await router.navigate({ to: '/challenges' })
      await router.invalidate()
    } catch (error) {
      console.error('Challenge reset failed:', error)
      toast.error(t('challenges:failedRestartChallenge'))
    } finally { setBusy(false) }
  }
  return <>
    <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 rounded-full border bg-white px-3 py-1.5 text-xs text-primary">
      <RotateCcw aria-hidden="true" className="size-3.5" />{t('common:restart')}
    </button>
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value) }}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>{t('challenges:flow.resetTitle', { defaultValue: 'Reset this challenge?' })}</DialogTitle>
        <p className="text-sm text-gray-600">{t('challenges:flow.resetDescription', { defaultValue: 'This resets your own progress in this challenge so you can test it again. Other participants are unaffected.' })}</p>
        <div className="mt-4 flex gap-3">
          <button type="button" disabled={busy} onClick={() => setOpen(false)} className="flex-1 rounded-xl border px-4 py-3">{t('common:cancel')}</button>
          <button type="button" disabled={busy} onClick={() => { void reset() }} className="flex-1 rounded-xl bg-primary px-4 py-3 text-white disabled:opacity-50">{busy ? t('common:loading') : t('common:restart')}</button>
        </div>
      </DialogContent>
    </Dialog>
  </>
}
