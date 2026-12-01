import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/Dialog'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from '@/components/atoms/Command'
import { useInvites } from '@/hooks/useInvites'
import { amplifyClient } from '@/utils/amplifyClient'

type UserProfile = Schema['UserProfile']['type']

interface UserInviteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  resourceType: 'household' | 'group'
  resourceId: string
  resourceName: string
  currentUserId: string
  currentUserCountry?: string
  onInviteSent?: () => void
}

export function UserInviteDialog({
  open,
  onOpenChange,
  resourceType,
  resourceId,
  resourceName,
  currentUserId,
  currentUserCountry,
  onInviteSent,
}: UserInviteDialogProps) {
  const { t } = useTranslation(['profile', 'common', 'validation'])

  const [username, setUsername] = useState('')
  const [isInviting, setIsInviting] = useState(false)
  const [searchResults, setSearchResults] = useState<Array<UserProfile>>([])
  const [isSearching, setIsSearching] = useState(false)
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null)

  const { createInviteAsync } = useInvites()

  const searchUsers = useCallback(
    async (query: string) => {
      if (!query.trim()) {
        setSearchResults([])
        return
      }

      setIsSearching(true)
      try {
        const filter: any = {}

        if (currentUserCountry) {
          filter.country = { eq: currentUserCountry }
        }

        const { data: users } = await amplifyClient.models.UserProfile.list({
          filter,
          limit: 10000000,
        })

        if (users) {
          const lowerQuery = query.trim().toLowerCase()
          const filteredUsers = users.filter(
            (user) =>
              user.id !== currentUserId &&
              user.name?.toLowerCase().includes(lowerQuery),
          )
          setSearchResults(filteredUsers)
        }
      } catch (err) {
        console.error(err)
      } finally {
        setIsSearching(false)
      }
    },
    [currentUserId, currentUserCountry],
  )

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      searchUsers(username)
    }, 300)

    return () => clearTimeout(timeoutId)
  }, [username, searchUsers])

  const handleInviteByUsername = async () => {
    if (!selectedUser) {
      toast.error(t('validation:pleaseSelectUser'))
      return
    }

    setIsInviting(true)
    try {
      await createInviteAsync({
        inviterId: currentUserId,
        inviteeId: selectedUser.id,
        resourceType,
        resourceId,
        accessType: 'member',
        inviteData: { message: `Join ${resourceName}` },
      })

      toast.success(t('profile:inviteSent'))
      setUsername('')
      setSelectedUser(null)
      setSearchResults([])
      onOpenChange(false)
      onInviteSent?.()
    } catch (err) {
      console.error(err)
      toast.error(t('profile:failedSendInvite'))
    } finally {
      setIsInviting(false)
    }
  }

  const handleGenerateLink = async () => {
    try {
      const invite = await createInviteAsync({
        inviterId: currentUserId,
        resourceType,
        resourceId,
        accessType: 'member',
        inviteData: { message: `Join ${resourceName}` },
      })

      const currentOrigin = window.location.origin
      const inviteUrl = `${currentOrigin}/invite/${invite?.id}`

      await navigator.clipboard.writeText(inviteUrl)
      toast.success(t('profile:copiedInviteLink'))
      onOpenChange(false)
    } catch (err) {
      console.error(err)
      toast.error(t('profile:failedCreateInvite'))
    }
  }

  const handleClose = () => {
    setUsername('')
    setSelectedUser(null)
    setSearchResults([])
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {resourceType === 'household'
              ? t('profile:inviteToHousehold')
              : t('profile:inviteToGroup')}
          </DialogTitle>
        </DialogHeader>
        <DialogDescription className="text-center">
          <div className="flex flex-col gap-6 w-full">
            <div className="flex flex-col gap-3">
              {selectedUser ? (
                <div className="flex items-center justify-between p-3 border rounded-md">
                  <Text
                    variant="body"
                    className="text-black! whitespace-nowrap"
                  >
                    {selectedUser.name || selectedUser.id}
                  </Text>
                  <Button
                    variant="tertriary"
                    className="w-fit"

                    onClick={() => {
                      setSelectedUser(null)
                      setUsername('')
                    }}
                  >
                    {t('common:cancel')}
                  </Button>
                </div>
              ) : (
                <div className="relative">
                  <Input
                    type="text"
                    placeholder={t('profile:searchUsers')}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                  {username && (
                    <Command className="absolute top-full mt-2 w-full min-h-22 h-fit rounded-md border bg-white shadow-lg z-50">
                      <CommandList>
                        {isSearching ? (
                          <div className="py-6 flex justify-center w-full">
                            <LoadingSpinner />
                          </div>
                        ) : searchResults.length === 0 ? (
                          <CommandEmpty>
                            {t('validation:userNotFound')}
                          </CommandEmpty>
                        ) : (
                          <CommandGroup>
                            {searchResults.map((user) => (
                              <CommandItem
                                key={user.id}
                                value={user.id}
                                onSelect={() => {
                                  setSelectedUser(user)
                                  setUsername(user.name || user.id)
                                }}
                              >
                                <div className="flex flex-col">
                                  <Text variant="body" className="text-black!">
                                    {user.name || user.id}
                                  </Text>
                                  {user.bio && (
                                    <Text
                                      variant="small"
                                      className="text-gray-500"
                                    >
                                      {user.bio}
                                    </Text>
                                  )}
                                </div>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        )}
                      </CommandList>
                    </Command>
                  )}
                </div>
              )}
              <Button
                onClick={handleInviteByUsername}
                disabled={isInviting || !selectedUser}
                className="w-full"
              >
                {isInviting ? t('common:loading') : t('profile:sendInvite')}
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 h-px bg-border" />
              <Text variant="small" className="text-gray-500">
                {t('common:or')}
              </Text>
              <div className="flex-1 h-px bg-border" />
            </div>

            <div className="flex flex-col gap-3">
              <Button
                variant="secondary"
                onClick={handleGenerateLink}
                className="w-full"
              >
                {t('profile:copyInviteLink')}
              </Button>
            </div>
          </div>
        </DialogDescription>
      </DialogContent>
    </Dialog>
  )
}
