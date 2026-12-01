import { createFileRoute, useMatches } from '@tanstack/react-router'
import { generateHTML } from '@tiptap/html'
import { useTranslation } from 'react-i18next'
import { useDocument } from '@/hooks/useDocument'
import { tiptapExtensions } from '@/utils/tiptapConfig'
import { Header } from '@/components/organisms/Header'
import { StageContent } from '@/components/organisms/StageContent'
import { safeJsonParse } from '@/utils/utils'

export const Route = createFileRoute('/privacy-policy')({
  component: PrivacyPolicyPage,
})

function PrivacyPolicyPage() {
  const { t } = useTranslation(['common'])
  const context = useMatches()[0].context
  const country = context.userCountry

  const {
    data: instructions,
    isLoading,
    error,
  } = useDocument(
    'privacy-policy',
    country,
    context.isAuthed ? undefined : 'identityPool',
  )

  if (isLoading || error || !instructions) {
    return
  }
  const htmlContent = instructions.content
    ? generateHTML(safeJsonParse(instructions.content, {}), tiptapExtensions)
    : ''

  return (
    <StageContent>
      <Header title={t('privacyPolicy')} className="border-x mb-6" />
      <div
        className="tiptap-content prose prose-sm max-w-none px-4"
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />
    </StageContent>
  )
}
