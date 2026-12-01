import { useLcaTemplates } from '@/hooks/useLcaTemplates'
import { safeJsonParse } from '@/utils/utils'
import { useQueryClient } from '@tanstack/react-query'
import { useMatches } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useSecureChallengeProgression } from '@/hooks/useChallengeProgress'
import { useLcaNode } from '@/hooks/useLcaNode'
import { LcaProductForm } from '@/components/organisms/LcaProductForm'

export function LcaForm({
  challengeId,
  currentNode,
  userChallengeData,
  saveOnly,
  onSave,
  lcaRequestId,
  disabled = false,
  onSubmittingChange,
  onChangesChange,
  reportRequestId,
  generalEntriesOnly = false,
  initialEntries,
}: {
  reportRequestId?: string
  generalEntriesOnly?: boolean
  initialEntries?: any[]
  challengeId?: string
  currentNode?: any
  userChallengeData?: any
  saveOnly?: boolean
  onSave?: () => void | Promise<void>
  lcaRequestId?: string
  disabled?: boolean
  onSubmittingChange?: (submitting: boolean) => void
  onChangesChange?: (changed: boolean) => void
}) {
  const queryClient = useQueryClient()
  const { t } = useTranslation('forms')
  const matches = useMatches()
  const { progressChallengeAsync } = useSecureChallengeProgression({
    challengeId: challengeId!,
  })
  const { data, loadingElement, errorElement } = useLcaNode({
    currentNode,
    userChallengeData,
    country: matches[0].context.userCountry,
  })
  const templates = useLcaTemplates(matches[0].context.userCountry)
  if (templates.isPending) return <span>…</span>
  if (loadingElement) return loadingElement
  if (errorElement) return errorElement
  return (
    <LcaProductForm
      data={data}
      templates={templates.data || undefined}
      defaultDomain={data?.domain || templates.data?.[0]?.domain}
      initialEntries={
        initialEntries ||
        safeJsonParse<any[]>(userChallengeData.lcaResponses, [])
          .filter((entry) =>
            reportRequestId
              ? entry.sourceRequestId === reportRequestId
              : generalEntriesOnly
                ? !entry.sourceRequestId
                : true,
          )
          .map((entry) => ({ ...entry, domain: entry.domain || data?.domain }))
      }
      saveOnly={saveOnly}
      disabled={disabled}
      allowUnchanged={!saveOnly || !!lcaRequestId}
      onSubmittingChange={onSubmittingChange}
      onChangesChange={onChangesChange}
      onSaveEntries={async (entries) => {
        const result = await progressChallengeAsync({
          actionType: 'LCA_SUBMIT',
          actionData: {
            entries,
            saveOnly,
            reportRequestId,
            generalEntriesOnly,
            ...(lcaRequestId ? { lcaRequestId } : {}),
          },
        })
        if (!result?.success)
          throw new Error(result?.error || 'Failed to save LCA entries')
        await queryClient.invalidateQueries({
          queryKey: ['lcaEntriesByChallenge'],
        })
        if (saveOnly || lcaRequestId) {
          toast.success(t('entriesSaved'))
          await onSave?.()
        }
      }}
    />
  )
}
