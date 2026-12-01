import { Link, createFileRoute, useMatches } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/atoms/Button'
import { Icon } from '@/components/atoms/Icon'
import { Text } from '@/components/atoms/Text'

import { NewHousholdForm } from '@/components/organisms/NewHousholdForm'
import { useInvites } from '@/hooks/useInvites'
import { useUserProfile } from '@/hooks/useUserProfile'
import { useJoinGroup } from '@/hooks/useGroups'

export const Route = createFileRoute('/_onboarding/onboarding/step5')({
  component: Onboardingstep5,
})

function Onboardingstep5() {
  const { t } = useTranslation(['onboarding', 'common'])
  const [dialogOpen, setDialogOpen] = useState(false)
  const navigate = Route.useNavigate()
  const [pendingInviteId, setPendingInviteId] = useState<string | null>(null)
  const matches = useMatches()
  const { userId } = matches[0].context as any

  useEffect(() => {
    const id = sessionStorage.getItem('pendingInviteId')
    if (id) {
      setPendingInviteId(id)
    }
  }, [])

  const { inviteById, isInviteByIdLoading, updateInviteAsync } = useInvites({
    inviteId: pendingInviteId || undefined,
  })

  const currentUserCountry = sessionStorage.getItem('selectedCountry')

  const { data: inviterProfiles, isLoading: isInviterLoading } = useUserProfile(
    {
      filter: { id: inviteById?.inviterId ?? undefined },
      enabled: !!inviteById?.inviterId,
    },
  )

  const inviterCountry = inviterProfiles?.[0]?.country
  const validInvite =
    inviteById && !isInviterLoading && inviterCountry === currentUserCountry
      ? inviteById
      : null

  const { updateUserProfileAsync } = useUserProfile({ enabled: false })
  const { mutateAsync: joinGroupAsync } = useJoinGroup()

  const handleJoin = async () => {
    if (!pendingInviteId || !validInvite) return
    try {
      await updateInviteAsync({
        id: pendingInviteId,
        status: 'accepted',
        inviteeId: userId,
      })

      if (validInvite.resourceType === 'household') {
        await updateUserProfileAsync({
          id: userId,
          householdId: validInvite.resourceId,
        })
      } else if (validInvite.resourceType === 'group') {
        await joinGroupAsync({ groupId: validInvite.resourceId })
      }

      sessionStorage.removeItem('pendingInviteId')
      toast.success(t('onboarding:step5.joinedSuccess'))
      navigate({ to: '/onboarding/step6' })
    } catch (err) {
      console.error(err)
      toast.error(t('onboarding:step5.joinFailed'))
    }
  }

  const inviteData = validInvite?.inviteData

  return (
    <>
      <Text variant="h1" className="text-center text-black!">
        {validInvite
          ? `${inviteData?.message || t('onboarding:step5.joinHouseholdTitle')}`
          : t('onboarding:step5.createHouseholdTitle')}
      </Text>

      <div className="relative shadow-5 rounded-2xl bg-white mx-4 max-w-[480px]">
        <div className="absolute bg-white rounded-full left-1/2 shadow-6 -translate-x-1/2 -translate-y-1/2 flex justify-center items-center w-20 aspect-square">
          <Icon name="homePlus" size={34} />
        </div>
        <Text
          variant="body"
          className="text-center text-black! px-4 pb-[50px] pt-[60px]"
        >
          {validInvite
            ? t('onboarding:step5.joinHouseholdDescription')
            : t('onboarding:step5.createHouseholdDescription')}
        </Text>
      </div>
      <div className="bottom-11 w-full px-11 flex md:flex-row-reverse max-md:flex-col gap-4 justify-center items-center">
        {!validInvite ? (
          <>
            <NewHousholdForm
              dialogOpen={dialogOpen}
              setDialogOpen={setDialogOpen}
              onComplete={() => navigate({ to: '/onboarding/step6' })}
            />
            <Button
              className="w-full md:w-72"
              onClick={() => setDialogOpen(true)}
            >
              {t('onboarding:step5.createHousehold')}
            </Button>
          </>
        ) : (
          <Button
            className="w-full md:w-72"
            onClick={handleJoin}
            disabled={isInviteByIdLoading}
          >
            {isInviteByIdLoading
              ? t('onboarding:step5.joining')
              : t('onboarding:step5.joinHousehold')}
          </Button>
        )}
        <Link
          to="/onboarding/step6"
          viewTransition={{ types: ['slide-right'] }}
          className="w-full md:w-72"
          onClick={() => sessionStorage.removeItem('pendingInviteId')}
        >
          <Button variant="secondary">{t('onboarding:step5.skip')}</Button>
        </Link>
      </div>
    </>
  )
}
