import { useRouter } from '@tanstack/react-router'
import {
  autoSignIn,
  confirmResetPassword,
  confirmSignUp,
  resendSignUpCode,
  resetPassword,
  signIn,
  signOut,
  signUp,
} from 'aws-amplify/auth'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { amplifyClient } from '@/utils/amplifyClient'
import { listAll, translateAmplifyError } from '@/utils/amplifyUtils'

export type SignupResponse = {
  success: boolean
  message?: string
}

export function useAuth() {
  const { t } = useTranslation('auth')
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const completeSignup = useCallback(async () => {
    try {
      const { nextStep } = await autoSignIn()
      if (nextStep.signInStep === 'DONE') {
        await router.invalidate()
        window.location.reload()
        await router.navigate({ to: '/onboarding/step1' })
      }
    } catch {
      await router.navigate({ to: '/login' })
    }
  }, [router])

  const login = useCallback(
    async (data: { email: string; password: string }) => {
      setError(null)
      setLoading(true)
      try {
        const { nextStep } = await signIn({
          username: data.email,
          password: data.password,
        })
        setLoading(false)
        if (nextStep.signInStep === 'DONE') {
          await router.invalidate()
          window.location.reload()
          await router.navigate({ to: '/onboarding/step1' })
          return { success: true }
        } else if (nextStep.signInStep === 'CONFIRM_SIGN_UP') {
          localStorage.setItem('confirmCodeEmail', data.email)
          await router.navigate({ to: '/email-code' })
        } else {
          setError(t('loginUnsuccessful'))
          return { success: false, message: t('loginUnsuccessful') }
        }
      } catch (e: unknown) {
        const message = translateAmplifyError(e, t)
        setError(message)
        setLoading(false)
        return { success: false, message }
      }
    },
    [router, t],
  )

  const signup = useCallback(
    async (data: {
      name: string
      email: string
      password: string
    }): Promise<SignupResponse> => {
      setError(null)
      try {
        const { nextStep } = await signUp({
          username: data.email,
          password: data.password,
          options: {
            userAttributes: {
              nickname: data.name,
              'custom:onboardingCompleted': 'false',
            },
            autoSignIn: true,
          },
        })

        if (nextStep.signUpStep === 'DONE') {
          await completeSignup()
        } else if (nextStep.signUpStep === 'CONFIRM_SIGN_UP') {
          localStorage.setItem('confirmCodeEmail', data.email)
          await router.navigate({ to: '/email-code' })
        } else {
          setError(t('signupUnsuccessful'))
          return { success: false, message: t('signupUnsuccessful') }
        }

        return { success: true }
      } catch (e: unknown) {
        const message = translateAmplifyError(e, t)
        setError(message)
        return { success: false, message }
      }
    },
    [completeSignup, router, t],
  )

  const logout = async () => {
    setError(null)
    try {
      try {
        const tokens = await listAll(amplifyClient.models.FCMToken.list)
        const fcmToken = tokens[0]?.token

        if (fcmToken) {
          await amplifyClient.mutations.unregisterFCMToken({ token: fcmToken })
        }
      } catch (e) {
        console.warn('Failed to unregister FCM token on logout:', e)
      }

      await signOut({ global: true })
      localStorage.clear()
      sessionStorage.clear()
      window.location.replace('/login')
    } catch (e: unknown) {
      console.error('Logout failed:', e)
      setError(translateAmplifyError(e, t) || t('logoutFailed'))
      localStorage.clear()
      sessionStorage.clear()
      window.location.replace('/login')
    }
  }

  const confirmCode = useCallback(
    async (code: string) => {
      setError(null)
      setLoading(true)
      try {
        const email = localStorage.getItem('confirmCodeEmail')
        if (!email) {
          await router.navigate({ to: '/signup' })
          setLoading(false)
          return { success: false, message: 'No email found for confirmation' }
        }

        const { nextStep } = await confirmSignUp({
          username: email,
          confirmationCode: code,
        })
        if (
          nextStep.signUpStep === 'DONE' ||
          nextStep.signUpStep === 'COMPLETE_AUTO_SIGN_IN'
        ) {
          await completeSignup()
          setLoading(false)
          return { success: true }
        } else {
          setLoading(false)
          setError(t('codeConfirmationFailed'))
          return { success: false, message: t('codeConfirmationFailed') }
        }
      } catch (e: unknown) {
        const message = translateAmplifyError(e, t)
        setError(message)
        setLoading(false)
        return { success: false, message }
      }
    },
    [completeSignup, router, t],
  )
  const resendCode = useCallback(async () => {
    setError(null)
    setLoading(true)
    try {
      const email = localStorage.getItem('confirmCodeEmail')
      if (!email) {
        setLoading(false)
        return { success: false }
      }
      await resendSignUpCode({ username: email })
      setLoading(false)
      return { success: true }
    } catch (e: unknown) {
      const message = translateAmplifyError(e, t)
      setError(message)
      setLoading(false)
      return { success: false, message }
    }
  }, [t])

  const forgotPassword = useCallback(
    async ({ email }: { email: string }) => {
      setLoading(true)
      setError(null)
      try {
        await resetPassword({ username: email })
        setLoading(false)
        return { success: true }
      } catch (e: unknown) {
        const message = translateAmplifyError(e, t)
        setError(message)
        setLoading(false)
        return { success: false, message }
      }
    },
    [t],
  )

  const confirmPasswordReset = useCallback(
    async ({
      email,
      code,
      newPassword,
    }: {
      email: string
      code: string
      newPassword: string
    }) => {
      setLoading(true)
      setError(null)
      try {
        await confirmResetPassword({
          username: email,
          confirmationCode: code,
          newPassword,
        })
        setLoading(false)
        toast.success(t('passwordResetSuccess'))
        await router.navigate({ to: '/login' })
        return { success: true }
      } catch (e: unknown) {
        const message = translateAmplifyError(e, t)
        setError(message)
        setLoading(false)
        return { success: false, message }
      }
    },
    [router, t],
  )

  return {
    loading,
    error,
    login,
    signup,
    logout,
    confirmCode,
    resendCode,
    forgotPassword,
    confirmPasswordReset,
  }
}
