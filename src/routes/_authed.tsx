import {
  Outlet,
  createFileRoute,
  redirect,
  useMatches,
} from '@tanstack/react-router'
import { useEffect, useState } from 'react'

import { DesktopNavBar } from '@/components/organisms/DesktopNavBar'
import { MobileNavBar } from '@/components/organisms/MobileNavBar'
import { NewPostForm } from '@/components/organisms/NewPostForm'
import { NotificationPrompt } from '@/components/organisms/NotificationPrompt'
import { BadgeCelebrationPopup } from '@/components/organisms/BadgeCelebrationPopup'
import { amplifyClient } from '@/utils/amplifyClient'

export const Route = createFileRoute('/_authed')({
  beforeLoad: ({ context }) => {
    if (!context.isAuthed) {
      console.log('LOGIN')
      throw redirect({
        to: '/login',
      })
    }

    if (!context.onboardingCompleted) {
      throw redirect({
        to: '/onboarding/step1',
      })
    }
  },
  component: AuthedLayout,
})

function AuthedLayout() {
  const matches = useMatches()
  const userId = matches[0]?.context?.userId
  const [newPostDialogOpen, setNewPostDialogOpen] = useState(false)
  const [prefilledChallengeId, setPrefilledChallengeId] = useState<
    string | undefined
  >(undefined)

  // Track user activity
  useEffect(() => {
    if (userId) {
      amplifyClient.models.UserProfile.update({
        id: userId,
        lastActivityAt: new Date().toISOString(),
      }).catch(() => { })
    }
  }, [userId])

  useEffect(() => {
    const handleOpenStoryPost = (event: CustomEvent) => {
      const { challengeId } = event.detail
      setPrefilledChallengeId(challengeId)
      setNewPostDialogOpen(true)
    }

    window.addEventListener(
      'openStoryPost',
      handleOpenStoryPost as EventListener,
    )

    return () => {
      window.removeEventListener(
        'openStoryPost',
        handleOpenStoryPost as EventListener,
      )
    }
  }, [])

  const handleDialogOpenChange = (open: boolean) => {
    setNewPostDialogOpen(open)
    if (!open) {
      setPrefilledChallengeId(undefined)
    }
  }

  return (
    <div
      className={
        'h-dvh md:pl-[calc(20%+44px)] md:pr-[20%] flex flex-col overflow-hidden'
      }
    >
      <div id="scroll-container" className="min-h-0 flex-1 overflow-y-auto">
        <Outlet />
        <div aria-hidden="true" className="h-24 shrink-0 md:hidden" />
      </div>
      <MobileNavBar onOpenNewPost={() => setNewPostDialogOpen(true)} />
      <NewPostForm
        dialogOpen={newPostDialogOpen}
        setDialogOpen={handleDialogOpenChange}
        prefilledChallengeId={prefilledChallengeId}
      />
      <DesktopNavBar onOpenNewPost={() => setNewPostDialogOpen(true)} />
      <NotificationPrompt />
      {userId && <BadgeCelebrationPopup key={userId} userId={userId} />}
    </div>
  )
}
