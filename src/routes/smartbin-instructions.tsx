import { createFileRoute, useMatches } from '@tanstack/react-router'
import { generateHTML } from '@tiptap/html'
import { useTranslation } from 'react-i18next'

import { FishingHook } from '@/components/organisms/FishingHook'
import { Header } from '@/components/organisms/Header'
import { StageContent } from '@/components/organisms/StageContent'
import { useDocument } from '@/hooks/useDocument'
import { tiptapExtensions } from '@/utils/tiptapConfig'
import { safeJsonParse } from '@/utils/utils'

export const Route = createFileRoute('/smartbin-instructions')({
  component: SmartBinInstructionsPage,
})

function SmartBinInstructionsPage() {
  const { t } = useTranslation(['households'])
  const context = useMatches()[0].context
  const country = context.userCountry

  const {
    data: instructions,
    isLoading,
    error,
  } = useDocument('smartbin-instructions', country)

  if (isLoading || error || !instructions) {
    return
  }
  const htmlContent = instructions.content
    ? generateHTML(safeJsonParse(instructions.content, {}), tiptapExtensions)
    : ''

  return (
    <StageContent>
      <Header title={t('smartBinInstructions')} className="border-x mb-6" />
      <div
        className="tiptap-content prose prose-sm max-w-none px-4"
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />
      <FishingHook />
    </StageContent>
  )
}
