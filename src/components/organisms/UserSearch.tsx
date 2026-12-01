import { Link } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Input } from '@/components/atoms/Input'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { useImages } from '@/hooks/useImages'
import { amplifyClient } from '@/utils/amplifyClient'

type SearchUser = {
    id: string
    name?: string | null
    bio?: string | null
    country?: string | null
    profilePictureName?: string | null
    interests?: Array<string> | null
    themes?: Array<string> | null
}

export function UserSearch({
    country,
    excludeUserIds = [],
    onSelect,
    selectedUserIds = [],
    placeholder,
    actionLabel,
    selectedActionLabel,
}: {
    country?: string
    excludeUserIds?: Array<string>
    selectedUserIds?: Array<string>
    placeholder?: string
    actionLabel?: string
    selectedActionLabel?: string
    onSelect: (user: SearchUser) => void
}) {
    const { t } = useTranslation(['profile', 'common'])
    const [query, setQuery] = useState('')
    const [users, setUsers] = useState<Array<SearchUser>>([])
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        const timeout = window.setTimeout(async () => {
            setLoading(true)

            try {
                console.log('CALLING SEARCH USERS', {
                    query,
                    country,
                    excludeUserIds,
                })
                if (!query.trim()) {
                    setUsers([])
                    setLoading(false)
                    return
                }

                const result = await amplifyClient.queries.searchUsers({
                    query,
                    country,
                    excludeUserIds,
                    limit: 20,
                })
                console.log('SEARCH USERS RESULT', result)
                if (!result.data?.success) {
                    throw new Error(result.data?.error || 'Failed to search users')
                }

                const rawUsers = result.data?.users

                const parsedUsers =
                    Array.isArray(rawUsers)
                        ? rawUsers
                        : typeof rawUsers === 'string'
                            ? JSON.parse(rawUsers)
                            : []

                console.log('PARSED USERS', parsedUsers)

                setUsers(parsedUsers as Array<SearchUser>)
            } catch (error) {
                console.error('Failed to search users:', error)
                setUsers([])
            } finally {
                setLoading(false)
            }
        }, 250)

        return () => window.clearTimeout(timeout)
    }, [query, country, JSON.stringify(excludeUserIds)])

    return (
        <div className="flex flex-col gap-3">
            <div className="relative">
                <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={placeholder || t('profile:searchMembers')}
                    className="pl-9"
                />
            </div>

            {loading ? (
                <div className="flex justify-center py-4">
                    <LoadingSpinner />
                </div>
            ) : (
                <div className="flex flex-col gap-2">
                    {Array.isArray(users) &&
                        users.map((user) => (
                            <UserSearchCard
                                key={user.id}
                                user={user}
                                selected={selectedUserIds.includes(user.id)}
                                actionLabel={actionLabel || t('profile:select')}
                                selectedActionLabel={selectedActionLabel || t('profile:selected')}
                                onSelect={() => onSelect(user)}
                            />
                        ))}

                    {!loading && users.length === 0 && (
                        <Text variant="small" className="text-gray-500">
                            {t('profile:noUsersFound')}
                        </Text>
                    )}
                </div>
            )}
        </div>
    )
}

function UserSearchCard({
    user,
    selected,
    actionLabel,
    selectedActionLabel,
    onSelect,
}: {
    user: SearchUser
    selected?: boolean
    actionLabel: string
    selectedActionLabel: string
    onSelect: () => void
}) {
    const { t } = useTranslation(['profile', 'common'])

    const { data: images } = useImages({
        params: {
            resourceType: 'userdata',
            resourceId: user.id,
            fileName: user.profilePictureName || '',
        },
        enabled: !!user.profilePictureName,
    })

    const imageUrl = images?.[0]?.signedUrl
    const initials = user.name?.slice(0, 1)?.toUpperCase() || '?'

    return (
        <div className="rounded-2xl border bg-gray p-3 flex items-center gap-3 text-left">
            <Link
                to="/profile/view/$id"
                params={{ id: user.id }}
                className="size-11 rounded-full bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center"
            >
                {imageUrl ? (
                    <img
                        src={imageUrl}
                        alt={user.name || t('common:userImage')}
                        className="size-full object-cover"
                    />
                ) : (
                    <Text variant="small" className="text-gray-500 font-medium!">
                        {initials}
                    </Text>
                )}
            </Link>

            <Link
                to="/profile/view/$id"
                params={{ id: user.id }}
                className="min-w-0 flex-1"
            >
                <Text variant="ui-label" className="text-black! truncate">
                    {user.name || t('profile:member')}
                </Text>

                {user.bio && (
                    <Text variant="small" className="text-gray-500 line-clamp-1">
                        {user.bio}
                    </Text>
                )}
            </Link>

            <button
                type="button"
                onClick={onSelect}
                disabled={selected}
                className="rounded-full bg-primary px-4 py-2 shrink-0 disabled:opacity-60"
            >
                <Text variant="small" className="text-white! font-medium!">
                    {selected ? selectedActionLabel : actionLabel}
                </Text>
            </button>
        </div>
    )
}