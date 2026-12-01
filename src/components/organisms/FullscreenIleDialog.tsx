import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'

// DialogContent portals to document.body, escaping the challenge page's stacking contexts.
export function FullscreenIleDialog({ open, onOpenChange, title, url }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  url: string
}) {
  const { t } = useTranslation('common')
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent showCloseButton={false} aria-describedby={undefined}
      className="fixed inset-0 left-0 top-0 z-[1100] flex h-dvh max-h-none w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-white p-0 sm:max-w-none md:max-h-none md:overflow-hidden">
      <div className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b bg-white px-4 pt-[env(safe-area-inset-top,0px)]">
        <DialogTitle className="min-w-0 flex-1 truncate text-base font-semibold text-black">{title}</DialogTitle>
        <button type="button" onClick={() => onOpenChange(false)} aria-label={t('close')}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gray-100 text-black">
          <X className="size-5" />
        </button>
      </div>
      {open && url && <iframe src={url} title={title} className="min-h-0 w-full flex-1 border-0 bg-white"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen />}
    </DialogContent>
  </Dialog>
}
