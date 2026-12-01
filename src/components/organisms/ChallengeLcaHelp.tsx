import type { ContentBlock } from '@/types/content'
import { generateHTML } from '@tiptap/html'
import { LcaHelpDialog } from '@/components/organisms/LcaHelpDialog'
import { tiptapExtensions } from '@/utils/tiptapConfig'

export function ChallengeLcaHelp({
  content,
}: {
  content?: ContentBlock | null
}) {
  const data =
    content?.block_data.type === 'lca' ? content.block_data.data : null
  const description = data?.description2 || data?.description
  if (!description) return null
  let document = description
  if (typeof description === 'string') {
    try {
      document = JSON.parse(description)
    } catch {
      document = {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: description }] },
        ],
      }
    }
  }
  try {
    return (
      <LcaHelpDialog
        descriptionHtml={generateHTML(document as any, tiptapExtensions)}
      />
    )
  } catch {
    return null
  }
}
