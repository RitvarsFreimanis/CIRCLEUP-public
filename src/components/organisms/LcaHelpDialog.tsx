import { useRef } from 'react'
import { HelpCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/atoms/Button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/atoms/Dialog'

export function LcaHelpDialog({ descriptionHtml }: { descriptionHtml: string }) {
  const { t } = useTranslation(['experience', 'common'])
  const titleRef = useRef<HTMLHeadingElement>(null)
  const hasText = descriptionHtml.replace(/<[^>]*>|&nbsp;|&#160;/g, '').trim()
  const hasMedia = /<(?:img|video)\b/i.test(descriptionHtml)

  if (!hasText && !hasMedia) return null

  const title = t('experience:taskLca.whatIsLca')

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="group inline-flex flex-col items-center gap-1.5 rounded-xl p-1.5 text-xs font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="flex size-11 items-center justify-center rounded-full border border-primary/20 bg-primary/10 transition-colors group-hover:bg-primary group-hover:text-white group-focus-visible:bg-primary group-focus-visible:text-white">
            <HelpCircle aria-hidden="true" className="size-5" />
          </span>
          {title}
        </button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        className="flex max-h-[85dvh] flex-col gap-4 overflow-hidden bg-white md:max-h-[85dvh] md:overflow-hidden"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          titleRef.current?.focus()
        }}
      >
        <DialogTitle
          ref={titleRef}
          tabIndex={-1}
          className="text-primary outline-none"
        >
          {title}
        </DialogTitle>
        <div
          tabIndex={0}
          className="tiptap-content min-h-0 overflow-y-auto overscroll-contain pr-2 text-gray-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          dangerouslySetInnerHTML={{ __html: descriptionHtml }}
        />
        <DialogClose asChild>
          <Button type="button" className="w-auto shrink-0 self-end">
            {t('common:close')}
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  )
}
