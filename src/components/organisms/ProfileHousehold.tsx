import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Home, Plus, UserPlus, Users } from 'lucide-react'
import type { Schema } from 'amplify/data/resource'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { NewHousholdForm } from '@/components/organisms/NewHousholdForm'
import { UserInviteDialog } from '@/components/organisms/UserInviteDialog'
import { useHousehold } from '@/hooks/useHousehold'
import { useImages } from '@/hooks/useImages'
import { useProfileHouseholdMembers } from '@/hooks/useProfileDashboardData'

type User = Schema['UserProfile']['type']

export function MemberAvatar({ user }: { user: User }) {
  const { data: images } = useImages({
    params: { resourceType: 'userdata', resourceId: user.id, fileName: user.profilePictureName || '' },
    enabled: !!user.profilePictureName,
  })
  return <span className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-teal-50 text-lg font-semibold text-primary">
    {(user.name || '?').slice(0, 1).toUpperCase()}
    {images?.[0]?.signedUrl && <img src={images[0].signedUrl} alt="" className="absolute inset-0 size-full object-cover" onError={event => { event.currentTarget.style.display = 'none' }} />}
  </span>
}

export function ProfileHousehold({ userId, country, householdId, loadingProfile }: {
  userId: string; country: string; householdId?: string | null; loadingProfile: boolean
}) {
  const { t } = useTranslation(['profile', 'common'])
  const [createOpen, setCreateOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [membersOpen, setMembersOpen] = useState(false)
  const query = useHousehold({ id: householdId || undefined, enabled: !!householdId })
  const membersQuery = useProfileHouseholdMembers(householdId)
  const members = membersQuery.data || []
  const household = query.data
  const buttonClass = 'inline-flex items-center gap-2 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-white'
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm md:p-6" aria-labelledby="profile-household">
      <div className="flex items-center justify-between gap-3">
        <h2 id="profile-household" className="flex items-center gap-2 text-lg font-bold text-black"><Home className="size-5 text-primary" />{household?.name || t('profile:myHousehold')}</h2>
        <Link to="/profile/invites" className="text-xs font-semibold text-primary">{t('profile:dashboard.manage', { defaultValue: 'Manage' })} →</Link>
      </div>
      {loadingProfile || (!!householdId && query.isLoading) ? <p role="status" className="mt-3 text-sm text-gray-500">{t('profile:dashboard.loading', { defaultValue: 'Loading…' })}</p>
        : !householdId ? <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-sm text-gray-500">{t('profile:dashboard.householdDescription', { defaultValue: 'Create a household to share your SmartBins with the people you live with.' })}</p>
          <button type="button" onClick={() => setCreateOpen(true)} className={buttonClass}><Plus className="size-4" />{t('profile:dashboard.createHousehold', { defaultValue: 'Create household' })}</button>
        </div> : <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="flex -space-x-2">
              {members.slice(0, 5).map(member => <Link key={member.id} to="/profile/view/$id" params={{ id: member.id === userId ? '0' : member.id }} title={member.name || ''} className="relative rounded-full focus:z-10"><MemberAvatar user={member} /></Link>)}
            </div>
            {membersQuery.isError ? <button type="button" onClick={() => void membersQuery.refetch()} className="text-xs text-amber-700">{t('profile:dashboard.membersFailed', { defaultValue: 'Could not load members. Retry' })}</button>
              : membersQuery.isPending ? <span className="text-xs text-gray-500">{t('profile:dashboard.loading', { defaultValue: 'Loading…' })}</span>
              : <button type="button" onClick={() => setMembersOpen(true)} className="rounded-full border border-gray-100 px-3 py-2 text-xs text-primary">{t('profile:dashboard.memberCount', { defaultValue: '{{count}} members', count: members.length })}</button>}
          </div>
          {household?.ownerId === userId && <button type="button" onClick={() => setInviteOpen(true)} className={buttonClass}><UserPlus className="size-4" />{t('profile:dashboard.invite', { defaultValue: 'Invite' })}</button>}
        </div>}

      <NewHousholdForm dialogOpen={createOpen} setDialogOpen={setCreateOpen} />
      {household && <UserInviteDialog open={inviteOpen} onOpenChange={setInviteOpen} resourceType="household" resourceId={household.id}
        resourceName={household.name} currentUserId={userId} currentUserCountry={country} />}
      <Dialog open={membersOpen} onOpenChange={setMembersOpen}>
        <DialogContent className="max-h-[80dvh] overflow-y-auto p-5">
          <DialogTitle className="flex items-center gap-2"><Users className="size-5 text-primary" />{household?.name || t('profile:myHousehold')}</DialogTitle>
          {members.map(member => <Link key={member.id} to="/profile/view/$id" params={{ id: member.id === userId ? '0' : member.id }} onClick={() => setMembersOpen(false)} className="flex items-center gap-3 rounded-xl p-2 hover:bg-gray-50">
            <MemberAvatar user={member} /><span className="text-sm font-medium">{member.name}</span>
          </Link>)}
        </DialogContent>
      </Dialog>
    </section>
  )
}
