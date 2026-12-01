import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { amplifyClient } from '@/utils/amplifyClient'
import { AMPLIFY_LIST_LIMIT } from '@/constants/amplify'
import {
  isSupported,
  onForegroundMessage,
  requestFCMToken,
} from '@/lib/firebase'

export function useNotifications() {
  const { t } = useTranslation('notifications')
  const queryClient = useQueryClient()

  const permissionQuery = useQuery({
    queryKey: ['notification-permission'],
    queryFn: () => {
      if (!isSupported()) return 'unsupported' as const
      return Notification.permission
    },
    staleTime: Infinity,
  })

  const registrationQuery = useQuery({
    queryKey: ['fcm-registration'],
    queryFn: async () => {
      const result = await amplifyClient.models.FCMToken.list({
        limit: AMPLIFY_LIST_LIMIT,
      })
      if (result.errors) {
        console.error('Failed to fetch FCM tokens:', result.errors)
        return null
      }
      return result.data[0] || null
    },
    enabled: isSupported() && permissionQuery.data === 'granted',
    staleTime: 60 * 1000,
  })

  const registerMutation = useMutation({
    mutationFn: async () => {
      if (Notification.permission !== 'granted') {
        const permission = await Notification.requestPermission()
        if (permission !== 'granted') {
          throw new Error(t('permissionDenied'))
        }
      }

      const tokenPromise = requestFCMToken()
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(t('tokenTimeout'))), 15000),
      )
      const token = await Promise.race([tokenPromise, timeoutPromise])
      if (!token) {
        throw new Error(t('tokenFailed'))
      }

      const result = await amplifyClient.mutations.registerFCMToken({ token })
      if (result.errors || !result.data?.success) {
        throw new Error(
          result.data?.error ||
            result.errors?.[0]?.message ||
            t('registrationError'),
        )
      }

      return token
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-permission'] })
      queryClient.invalidateQueries({ queryKey: ['fcm-registration'] })
      toast.success(t('registrationSuccess'))
    },
    onError: (error) => {
      console.error('Registration failed:', error)
      toast.error(t('registrationFailed'), {
        description: error instanceof Error ? error.message : t('unknownError'),
      })
    },
  })

  const unregisterMutation = useMutation({
    mutationFn: async () => {
      const currentToken = registrationQuery.data?.token

      if (!currentToken) {
        const freshToken = await requestFCMToken().catch(() => null)
        if (!freshToken) {
          return
        }

        const result = await amplifyClient.mutations.unregisterFCMToken({
          token: freshToken,
        })
        if (result.errors || !result.data?.success) {
          throw new Error(
            result.data?.error ||
              result.errors?.[0]?.message ||
              t('unregistrationError'),
          )
        }
        return
      }

      const result = await amplifyClient.mutations.unregisterFCMToken({
        token: currentToken,
      })
      if (result.errors || !result.data?.success) {
        throw new Error(
          result.data?.error ||
            result.errors?.[0]?.message ||
            t('unregistrationError'),
        )
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-permission'] })
      queryClient.invalidateQueries({ queryKey: ['fcm-registration'] })
      toast.success(t('unregistrationSuccess'))
    },
    onError: (error) => {
      console.error('Unregistration failed:', error)
      queryClient.invalidateQueries({ queryKey: ['fcm-registration'] })
      toast.error(t('unregistrationFailed'), {
        description: error instanceof Error ? error.message : t('unknownError'),
      })
    },
  })

  useEffect(() => {
    if (!isSupported()) return

    const unsubscribe = onForegroundMessage((payload) => {
      const title = payload.notification?.title || t('appName')
      const body = payload.notification?.body || ''
      toast(title, { description: body })

      if (Notification.permission === 'granted') {
        navigator.serviceWorker.ready.then((registration) => {
          registration.showNotification(title, {
            body,
            icon: '/icons/icon-192x192.png',
            badge: '/icons/icon-72x72.png',
            data: payload.data || {},
          })
        })
      }
    })

    return () => {
      unsubscribe?.()
    }
  }, [t])

  const registeredToken = registrationQuery.data?.token

  useEffect(() => {
    if (!isSupported()) return
    if (permissionQuery.data !== 'granted') return
    if (!registeredToken) return

    let cancelled = false

    const checkTokenRefresh = async () => {
      const currentToken = await requestFCMToken()
      if (!currentToken || cancelled) return

      if (currentToken !== registeredToken) {
        console.log('FCM token changed, re-registering')

        await amplifyClient.mutations
          .unregisterFCMToken({ token: registeredToken })
          .catch(() => {})

        if (cancelled) return

        const result = await amplifyClient.mutations.registerFCMToken({
          token: currentToken,
        })

        if (result.data?.success && !cancelled) {
          queryClient.invalidateQueries({ queryKey: ['fcm-registration'] })
        }
      }
    }

    checkTokenRefresh()

    return () => {
      cancelled = true
    }
  }, [permissionQuery.data, registeredToken, queryClient])

  const isRegistered = !!registrationQuery.data

  return {
    permission: permissionQuery.data,
    isSupported: isSupported(),
    isRegistered,
    isRegistering: registerMutation.isPending,
    requestPermission: registerMutation.mutate,
    unregister: unregisterMutation.mutate,
    isUnregistering: unregisterMutation.isPending,
  }
}
