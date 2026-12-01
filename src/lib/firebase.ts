import { initializeApp } from 'firebase/app'
import {

  getMessaging,
  getToken,
  onMessage
} from 'firebase/messaging'
import type { FirebaseApp } from 'firebase/app';
import type { Messaging } from 'firebase/messaging';
import { getAnalytics, isSupported as isAnalyticsSupported, setUserProperties } from 'firebase/analytics'

const firebaseConfig = {
  apiKey: 'YOUR_FIREBASE_API_KEY',
  authDomain: 'YOUR_FIREBASE_AUTH_DOMAIN',
  projectId: 'YOUR_FIREBASE_PROJECT_ID',
  storageBucket: 'YOUR_FIREBASE_STORAGE_BUCKET',
  messagingSenderId: 'YOUR_FIREBASE_MESSAGING_SENDER_ID',
  appId: 'YOUR_FIREBASE_APP_ID',
  measurementId: 'YOUR_FIREBASE_MEASUREMENT_ID',
}
const VAPID_KEY = 'YOUR_PUBLIC_VAPID_KEY'

let app: FirebaseApp | null = null
let messaging: Messaging | null = null

function isSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'Notification' in window &&
    'PushManager' in window
  )
}

function getFirebaseApp(): FirebaseApp {
  if (!app) {
    app = initializeApp(firebaseConfig)

    if (typeof window !== 'undefined') {
      isAnalyticsSupported()
        .then((supported) => {
          if (supported) {
            const analytics = getAnalytics(app!)

            // 👇 ADD THIS HERE
            setUserProperties(analytics, {
              environment: import.meta.env.MODE, // 'development' | 'production'
              app_version: 'gen2',
            })
          }
        })
        .catch(() => { })
    }
  }

  return app
}

function getFirebaseMessaging(): Messaging | null {
  if (!isSupported()) return null
  if (!messaging) {
    messaging = getMessaging(getFirebaseApp())
  }
  return messaging
}

async function getActiveServiceWorkerRegistration(): Promise<ServiceWorkerRegistration> {
  const registration = await navigator.serviceWorker.register(
    '/firebase-messaging-sw.js',
  )

  if (registration.active) return registration

  return new Promise((resolve, reject) => {
    const sw = registration.installing ?? registration.waiting
    if (!sw) {
      resolve(registration)
      return
    }
    sw.addEventListener('statechange', function handler() {
      if (sw.state === 'activated') {
        sw.removeEventListener('statechange', handler)
        resolve(registration)
      } else if (sw.state === 'redundant') {
        sw.removeEventListener('statechange', handler)
        reject(new Error('Service worker failed to activate'))
      }
    })
  })
}

export async function requestFCMToken(): Promise<string | null> {
  const msg = getFirebaseMessaging()
  if (!msg) return null

  const registration = await getActiveServiceWorkerRegistration()

  const token = await getToken(msg, {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration,
  })

  return token
}

export function onForegroundMessage(
  callback: (payload: any) => void,
): (() => void) | null {
  const msg = getFirebaseMessaging()
  if (!msg) return null

  const unsubscribe = onMessage(msg, callback)
  return unsubscribe
}

export { isSupported }

export function initFirebase() {
  getFirebaseApp()
}
