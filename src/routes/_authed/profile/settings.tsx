import { createFileRoute } from '@tanstack/react-router'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/atoms/Button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/atoms/Dialog'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { ClearBg } from '@/components/organisms/ClearBg'
import { Header } from '@/components/organisms/Header'
import { useNotifications } from '@/hooks/useNotifications'
import { showCookiePreferences } from '@/lib/cookieconsent'
import { amplifyClient } from '@/utils/amplifyClient'

export const Route = createFileRoute('/_authed/profile/settings')({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['profile', 'common', 'notifications'])
  const [isDeleting, setIsDeleting] = useState(false)
  const [open, setOpen] = useState(false)
  const {
    permission,
    isSupported: notificationsSupported,
    isRegistered,
    requestPermission,
    isRegistering,
    unregister,
    isUnregistering,
  } = useNotifications()
  const handleDeleteProfile = useCallback(async () => {
    setIsDeleting(true)
    console.log('[PROFILE_DELETE] Starting profile deletion')

    try {
      console.log('[PROFILE_DELETE] Calling Lambda function')
      const result = await amplifyClient.mutations.deleteMyAccount()

      console.log('[PROFILE_DELETE] Lambda response:', result)

      if (result.errors || !result.data?.success) {
        const errorMsg =
          result.data?.error || result.errors?.[0]?.message || 'Unknown error'
        throw new Error(errorMsg)
      }

      console.log(
        `[PROFILE_DELETE] Successfully deleted ${result.data.totalDeleted} records`,
      )
      console.log('[PROFILE_DELETE] Deletion details:', result.data.results)

      console.log('[PROFILE_DELETE] Clearing local storage')
      localStorage.clear()
      sessionStorage.clear()

      document.cookie.split(';').forEach((c) => {
        document.cookie = c
          .replace(/^ +/, '')
          .replace(/=.*/, `=;expires=${new Date().toUTCString()};path=/`)
      })

      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (window.indexedDB) {
        const dbs = await window.indexedDB.databases()
        dbs.forEach((db) => {
          if (db.name) {
            window.indexedDB.deleteDatabase(db.name)
          }
        })
      }

      console.log('[PROFILE_DELETE] Cleanup complete, redirecting to signup')
      toast.success(t('profile:profileDeletedSuccess'))

      await new Promise((resolve) => setTimeout(resolve, 500))

      window.location.href = '/signup'
    } catch (error: any) {
      console.error('[PROFILE_DELETE] Error:', error)
      toast.error(t('profile:profileDeleteFailed'), {
        description: error.message || t('common:error'),
      })
      setIsDeleting(false)
    }
  }, [t])

  return (
    <div className="relative flex flex-col pb-8 md:pb-16">
      <ClearBg />
      <Header
        title={t('profile:settings')}
        arrowPositon="left"
        arrowTo="/profile/view/0"
      />
      <div className="flex flex-col p-6 md:p-12 items-center">
        <div className="rounded-[10px] shadow-7 p-4 md:p-14 flex flex-col gap-8 w-full">
          <div className="flex flex-col gap-3">
            <Text
              className="text-black!"
              variant="h4"
              mobileVariant="h3"
              as="div"
            >
              {t('profile:privacy')}
            </Text>
            <Text as="div">{t('profile:privacyDescription')}</Text>
            <Button
              variant="secondary"
              className="w-fit mt-2"
              onClick={showCookiePreferences}
            >
              {t('profile:manageCookies')}
            </Button>
          </div>

          <div className="flex flex-col gap-3">
            <Text
              className="text-black!"
              variant="h4"
              mobileVariant="h3"
              as="div"
            >
              {t('notifications:notificationsTitle')}
            </Text>
            <Text as="div">
              {!notificationsSupported
                ? t('notifications:notificationsUnsupported')
                : permission === 'denied'
                  ? t('notifications:notificationsDenied')
                  : isRegistered
                    ? t('notifications:notificationsEnabled')
                    : t('notifications:notificationsDefault')}
            </Text>
            {notificationsSupported &&
              permission !== 'denied' &&
              !isRegistered && (
                <Button
                  variant="secondary"
                  className="w-fit mt-2"
                  onClick={() => requestPermission()}
                  disabled={isRegistering}
                >
                  {isRegistering
                    ? t('notifications:enabling')
                    : t('notifications:enableNotifications')}
                </Button>
              )}
            {notificationsSupported && isRegistered && (
              <Button
                variant="secondary"
                className="w-fit mt-2"
                onClick={() => unregister()}
                disabled={isUnregistering}
              >
                {isUnregistering
                  ? t('notifications:disabling')
                  : t('notifications:disableNotifications')}
              </Button>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <Text
              variant="h4"
              mobileVariant="h3"
              className="text-red-900!"
              as="div"
            >
              {t('profile:deleteAccount')}
            </Text>
            <Text className="text-red-700!" as="div">
              {t('profile:deleteProfileDescription')}
            </Text>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button variant="primary" className="w-fit mt-2">
                  {t('profile:deleteAccount')}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{t('profile:deleteAccount')}</DialogTitle>
                  <DialogDescription className="text-center py-2">
                    <Text className="text-gray-600 font-normal" as="div">
                      {t('profile:deleteProfileConfirm')}
                    </Text>
                    <ul className="mt-3 text-left text-gray-600 space-y-1">
                      <li>{t('profile:deleteProfileItems')}</li>
                    </ul>
                    <Text className="text-red-600 font-semibold mt-4" as="div">
                      {t('profile:cannotBeUndone')}
                    </Text>
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button
                    variant="secondary"
                    onClick={() => setOpen(false)}
                    disabled={isDeleting}
                  >
                    {t('common:cancel')}
                  </Button>
                  <Button
                    variant="primary"
                    onClick={handleDeleteProfile}
                    disabled={isDeleting}
                  >
                    {isDeleting ? (
                      <LoadingSpinner className="size-5" />
                    ) : (
                      t('profile:deleteAccount')
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>
    </div>
  )
}
