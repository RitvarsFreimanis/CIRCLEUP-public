import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MoreHorizontal, UserRound } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useAppContext } from '@/hooks/useAppContext'
import { useImages } from '@/hooks/useImages'
import { useUserProfile } from '@/hooks/useUserProfile'
import { useReportDialog } from '@/components/organisms/ReportDialog'

export function AccountMenu() {
  const { t } = useTranslation(['common', 'auth'])
  const { userId } = useAppContext()
  const { logout } = useAuth()
  const report = useReportDialog()
  const [open, setOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const { data: profiles } = useUserProfile({ filter: { id: userId } })
  const profile = profiles?.[0]
  const { data: images } = useImages({
    params: { resourceType: 'userdata', resourceId: userId, fileName: profile?.profilePictureName || '' },
    enabled: !!profile?.profilePictureName,
  })

  useEffect(() => {
    if (!open) return
    const pointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !ref.current?.contains(event.target)) setOpen(false)
    }
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); trigger.current?.focus() }
    }
    document.addEventListener('pointerdown', pointer)
    document.addEventListener('keydown', keyboard)
    return () => {
      document.removeEventListener('pointerdown', pointer)
      document.removeEventListener('keydown', keyboard)
    }
  }, [open])

  const itemClass = 'block w-full rounded-xl px-4 py-3 text-left text-sm text-black hover:bg-gray-50'
  return (
    <div ref={ref} className="relative z-40 shrink-0">
      <button ref={trigger} type="button" onClick={() => setOpen(value => !value)}
        aria-expanded={open} aria-label={t('common:profile')}
        className="flex items-center gap-1 rounded-full border border-gray-200 bg-white p-1.5 shadow-sm">
        <span className="relative flex size-8 items-center justify-center overflow-hidden rounded-full bg-gray-100 text-primary">
          <UserRound aria-hidden="true" className="size-5" />
          {images?.[0]?.signedUrl && <img src={images[0].signedUrl} alt="" className="absolute inset-0 size-full object-cover"
            onError={event => { event.currentTarget.style.display = 'none' }} />}
        </span>
        <MoreHorizontal aria-hidden="true" className="mx-1 size-4 text-gray-500" />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-gray-100 bg-white p-2 shadow-lg">
          <Link to="/" onClick={() => setOpen(false)} className={itemClass}>{t('common:viewProfile')}</Link>
          <Link to="/profile/settings" onClick={() => setOpen(false)} className={itemClass}>{t('common:settings')}</Link>
          <button type="button" className={itemClass} onClick={() => { setOpen(false); report.open() }}>{t('common:reportProblem')}</button>
          <button type="button" className={`${itemClass} text-gray-500 disabled:opacity-50`} disabled={signingOut} onClick={async () => {
            setSigningOut(true)
            try { await logout(); setOpen(false) } finally { setSigningOut(false) }
          }}>{t('auth:logout')}</button>
        </div>
      )}
    </div>
  )
}
