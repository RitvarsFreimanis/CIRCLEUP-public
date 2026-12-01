import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import type { Schema } from 'amplify/data/resource'
import { Dialog, DialogContent } from '@/components/atoms/Dialog'
import { Text } from '@/components/atoms/Text'

type GroupMember = Schema['GroupMember']['type']
type UserProfile = Schema['UserProfile']['type']

interface SelectedMember {
  membership: GroupMember
  user: UserProfile
}

interface GroupMemberDialogProps {
  selectedMember: SelectedMember | null
  setSelectedMember: (member: SelectedMember | null) => void
  isCurrentUserAdmin: boolean
  onRemove: (userId: string) => void
  onMakeAdmin: (userId: string) => void
}

export const GroupMemberDialog = ({
  selectedMember,
  setSelectedMember,
  isCurrentUserAdmin,
  onRemove,
  onMakeAdmin,
}: GroupMemberDialogProps) => {
  const { t } = useTranslation(['profile', 'common'])

  if (!selectedMember) return null

  const isSelectedMemberAdmin = selectedMember.membership.role === 'admin'

  return (
    <Dialog
      open={!!selectedMember}
      onOpenChange={(open) => !open && setSelectedMember(null)}
    >
      <DialogContent
        showCloseButton={false}
        className="bg-grey border-none p-0 gap-0 w-64"
      >
        {isCurrentUserAdmin && !isSelectedMemberAdmin && (
          <>
            <button
              onClick={() => {
                onRemove(selectedMember.user.id)
                setSelectedMember(null)
              }}
              className="py-5 border-b border-white/10 cursor-pointer"
            >
              <Text variant="small" className="text-[#FF7777]!">
                {t('profile:removeFromGroup')}
              </Text>
            </button>

            <button
              onClick={() => {
                onMakeAdmin(selectedMember.user.id)
                setSelectedMember(null)
              }}
              className="py-5 border-b border-white/10 cursor-pointer"
            >
              <Text variant="small" className="text-white!">
                {t('profile:makeAdmin')}
              </Text>
            </button>
          </>
        )}

        <Link
          to="/profile/view/$id"
          params={{ id: selectedMember.user.id }}
          className="py-5 border-b border-white/10 cursor-pointer block text-center"
        >
          <Text variant="small" className="text-white!">
            {t('common:goToAccount')}
          </Text>
        </Link>

        <button className="py-5" onClick={() => setSelectedMember(null)}>
          <Text
            variant="small"
            className="text-white! opacity-50 cursor-pointer"
          >
            {t('common:cancel')}
          </Text>
        </button>
      </DialogContent>
    </Dialog>
  )
}
