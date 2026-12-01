import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/Dialog'
import { useNotifications } from '@/hooks/useNotifications'

const PROMPT_DISMISSED_KEY = 'notification_prompt_dismissed'

export function NotificationPrompt() {
  const { t } = useTranslation('notifications')
  const [open, setOpen] = useState(false)
  const { permission, isSupported, requestPermission, isRegistering } =
    useNotifications()

  useEffect(() => {
    if (!isSupported) return
    if (permission !== 'default') return

    const dismissed = sessionStorage.getItem(PROMPT_DISMISSED_KEY)
    if (dismissed) return

    const timer = setTimeout(() => {
      setOpen(true)
    }, 3000)

    return () => clearTimeout(timer)
  }, [permission, isSupported])

  const handleEnable = () => {
    requestPermission(undefined, {
      onSuccess: () => {
        setOpen(false)
      },
      onError: () => {
        setOpen(false)
      },
    })
  }

  const handleDismiss = () => {
    sessionStorage.setItem(PROMPT_DISMISSED_KEY, 'true')
    setOpen(false)
  }

  if (!isSupported || permission !== 'default') return null

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleDismiss()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('promptTitle')}</DialogTitle>
          <DialogDescription>
            <Text className="text-gray-600 font-normal" as="div">
              {t('promptDescription')}
            </Text>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" onClick={handleDismiss}>
            {t('notNow')}
          </Button>
          <Button
            variant="primary"
            onClick={handleEnable}
            disabled={isRegistering}
          >
            {isRegistering ? t('enabling') : t('enable')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
