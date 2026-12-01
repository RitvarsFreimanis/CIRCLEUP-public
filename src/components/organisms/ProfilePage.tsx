import { Link, useMatches } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import type { Schema } from 'amplify/data/resource'

import { ClearBg } from '@/components/organisms/ClearBg'

import ElectronicsIcon from '@/assets/icons/electronics.svg?react'
import FlameIcon from '@/assets/icons/flame.svg?react'
import FoodIcon from '@/assets/icons/food.svg?react'
import MedalIcon from '@/assets/icons/medal.svg?react'
import PackagingIcon from '@/assets/icons/packaging.svg?react'
import PencilIcon from '@/assets/icons/pencil.svg?react'
import TextileIcon from '@/assets/icons/textile.svg?react'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { Header } from '@/components/organisms/Header'
import { ProfileNavMenuMobile } from '@/components/organisms/ProfileNavMenuMobile'
import { useAllBadges, useAllBadgesForUser } from '@/hooks/useBadges'
import { useAllUserHabits } from '@/hooks/useHabits'
import { useHousehold } from '@/hooks/useHousehold'
import { useImages } from '@/hooks/useImages'
import { useUserProfile } from '@/hooks/useUserProfile'

type UserProfile = Schema['UserProfile']['type']




function ProfilePlaceholderIcon({
    size = 'md',
}: {
    size?: 'sm' | 'md' | 'lg'
}) {
    const iconSize =
        size === 'lg' ? 'size-14 md:size-24' : size === 'md' ? 'size-8' : 'size-5'

    return (
        <div className="w-full h-full rounded-full bg-[#F7F7F7] flex items-center justify-center">
            <svg
                viewBox="0 0 24 24"
                fill="none"
                className={`${iconSize} text-primary`}
                aria-hidden="true"
            >
                <path
                    d="M12 12.5c2.35 0 4.25-1.9 4.25-4.25S14.35 4 12 4 7.75 5.9 7.75 8.25 9.65 12.5 12 12.5Z"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <path
                    d="M4.75 20c.8-3.25 3.55-5.4 7.25-5.4s6.45 2.15 7.25 5.4"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </svg>
        </div>
    )
}

export function ProfilePage({ profileId = '0', children }: {
    profileId?: string
    children?: ReactNode
}) {
    const { t } = useTranslation(['profile'])
    const matches = useMatches()
    const context = matches[0].context
    const otherUser = profileId !== '0' && profileId !== context.userId
    const profileUserId = otherUser ? profileId : context.userId

    const { data, isLoading } = useUserProfile({
        filter: {
            id: profileUserId,
        },
    })

    const user = data?.[0]

    if (isLoading) {
        return (
            <div className="flex justify-center pt-12">
                <LoadingSpinner />
            </div>
        )
    }

    if (!user) {
        return (
            <div role="alert" className="flex flex-col items-center gap-2 px-4 py-12 text-center">
                <Text variant="h4" className="text-black!">{t('profile:somethingWentWrong')}</Text>
                <Text>{t('profile:couldNotFindUser')}</Text>
            </div>
        )
    }

    return (
        <div className="relative flex flex-col items-center pb-8 md:pb-16">
            <ClearBg />

            {otherUser && (
                <Header
                    arrowPositon="left"
                    arrowTo="/community"
                    className="absolute!"
                    noBorder
                />
            )}

            <div
                className={`w-full md:flex justify-center pt-11 pb-8 md:py-18 ${otherUser ? 'bg-accent' : 'bg-white'} md:border-x`}
            >
                <UserInfo user={user} editable={!otherUser} />
            </div>
            {otherUser ? (
                <div className="w-full border-x">
                    <div className="bg-accent w-full mb-3.5">
                        <ProfileSectionSwitcher userId={profileId} />
                    </div>
                    {children}
                </div>
            ) : (
                <div className="flex flex-col gap-6 w-full px-4 md:px-12">
                    <ProfileStats profileId={profileId} />
                    <>
                        <Badges />
                        <div className="md:hidden mt-2">
                            <ProfileNavMenuMobile />
                        </div>
                    </>
                </div>
            )}
        </div>
    )
}

const Badges = () => {
    const { t } = useTranslation(['profile'])
    const { data: allBadges } = useAllBadges()

    const earnedBadges = allBadges.filter((b: any) => b.earned)
    const unearnedBadges = allBadges.filter((b: any) => !b.earned)
    const totalBadges = allBadges.length
    const earnedCount = earnedBadges.length

    const displayBadges = [
        ...earnedBadges.slice(0, 5),
        ...unearnedBadges.slice(0, Math.max(0, 5 - earnedBadges.length)),
    ].slice(0, 5)

    return (
        <div>
            <div className="flex items-baseline">
                <Text variant="h4" mobileVariant="h3" className="text-black!">
                    {t('profile:badges')}
                </Text>

                <Text as="span" className="text-primary! ml-3">
                    {earnedCount}
                </Text>
                <Text as="span">/{totalBadges}</Text>
                <Link to="/profile/badges" className="ml-auto">
                    <Text
                        variant="ui-label"
                        mobileVariant="small"
                        className="text-primary! md:font-medium!"
                    >
                        {t('profile:viewAll')}
                    </Text>
                </Link>
            </div>
            <div className="w-full bg-white shadow-5 border rounded-2xl flex gap-4 px-2.5 py-5 mt-2">
                {displayBadges.map((badge: any, idx: number) => (
                    <div
                        key={badge.code}
                        className={`aspect-square rounded-full w-full overflow-hidden ${idx === 4 ? 'max-md:hidden' : ''}`}
                    >
                        <img
                            src={badge.image}
                            className={`w-full h-full object-cover bg-grey ${!badge.earned && 'opacity-30 grayscale'}`}
                        />
                    </div>
                ))}
            </div>
        </div>
    )
}
const ProfileSectionSwitcher = ({ userId }: { userId: string }) => {
    const { t } = useTranslation(['profile'])
    const matches = useMatches()
    const currentRoute = matches[matches.length - 1]

    const sections = [
        {
            title: t('profile:journey'),
            to: '/profile/view/$id',
            params: { id: userId },
            routeId: '/_authed/profile/view/$id/',
        },
        {
            title: t('profile:groups'),
            to: '/profile/view/$id/groups',
            params: { id: userId },
            routeId: '/_authed/profile/view/$id/groups',
        },
        {
            title: t('profile:challenges'),
            to: '/profile/view/$id/challenges',
            params: { id: userId },
            routeId: '/_authed/profile/view/$id/challenges',
        },
    ]

    return (
        <div className="relative w-full bg-white rounded-t-[10px] flex justify-between p-4 border-b">
            {sections.map((section) => {
                const isActive = currentRoute.routeId === section.routeId
                return (
                    <Link
                        key={section.title}
                        to={section.to}
                        params={section.params}
                        className="relative"
                    >
                        <div
                            className={`px-4 py-1 rounded-t-[10px] ${isActive && 'bg-accent'}`}
                        >
                            <Text className={isActive ? 'font-bold! text-primary!' : ''}>
                                {section.title}
                            </Text>
                        </div>
                        {isActive && (
                            <div className=" absolute -bottom-4.5 h-1 w-full bg-primary rounded-full mt-2.5" />
                        )}
                    </Link>
                )
            })}
        </div>
    )
}

const UserInfo = ({
    editable,
    user,
}: {
    editable: boolean
    user: UserProfile
}) => {
    const { data: image, error } = useImages({
        params: {
            resourceType: 'userdata',
            resourceId: user.id,
            fileName: user.profilePictureName || '',
        },
        enabled: !!user.profilePictureName,
    })

    const { data: household } = useHousehold({
        id: user.householdId ?? undefined,
        enabled: !!user.householdId,
    })

    return (
        <div className="flex max-md:flex-col items-center gap-6 md:gap-8">
            <Link
                to="/profile/edit"
                disabled={!editable}
                className="relative h-[100px] w-[100px] md:h-[180px] md:w-[180px] rounded-full bg-[#F7F7F7] overflow-hidden flex items-center justify-center"
            >
                <ProfilePlaceholderIcon size="lg" />

                {!error && image?.[0]?.signedUrl && (
                    <img
                        src={image[0].signedUrl}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover rounded-full"
                        onError={(event) => {
                            event.currentTarget.style.display = 'none'
                        }}
                    />
                )}

                {editable && (
                    <div className="absolute left-1/2 -translate-x-1/2 bottom-0 translate-y-1/2 bg-primary rounded-full p-1 border-white border-4 box-border z-10">
                        <PencilIcon className="size-4" />
                    </div>
                )}
            </Link>
            <div className="max-md:text-center gap-[5px] md:gap-2.5 flex flex-col max-md:items-center">
                <Text variant="h4" mobileVariant="h3" className="text-black!">
                    {user.name}
                </Text>
                <Text variant="small" as="p">
                    {household?.name}
                </Text>
                <Text variant="small" className="text-black!" as="p">
                    {user.bio}
                </Text>
            </div>
        </div>
    )
}

export const ProfileStats = ({ profileId = '0' }: { profileId?: string }) => {
    const { t } = useTranslation(['profile'])
    const matches = useMatches()
    const context = matches[0].context
    const profileUserId = profileId === '0' ? context.userId : profileId
    const { data: badgeSource } = useAllBadgesForUser(profileUserId)
    const earnedCount = badgeSource.filter((b) => b.earned).length || 0

    const { data: userProfiles } = useUserProfile({
        filter: { id: profileUserId },
    })
    const userProfile = userProfiles?.[0]
    const co2Food = Math.round(userProfile?.co2AvoidedFood ?? 0) || 0
    const co2Packaging = Math.round(userProfile?.co2AvoidedPackaging ?? 0) || 0
    const co2Textile = Math.round(userProfile?.co2AvoidedTextile ?? 0) || 0
    const co2Electronics = Math.round(userProfile?.co2AvoidedElectronics ?? 0) || 0

    const { data: habitsWithProgress } = useAllUserHabits(
        profileUserId,
        context.userCountry,
    )
    const maxStreak =
        habitsWithProgress?.reduce(
            (max, hwp) =>
                hwp.progress?.currentStreak && hwp.progress.currentStreak > max
                    ? hwp.progress.currentStreak
                    : max,
            0,
        ) || 0

    return (
        <div className="grid grid-cols-2 xl:grid-cols-4 w-full gap-1">
            <div className="shadow-5 rounded-2xl border flex flex-col items-center justify-center col-span-2 py-6">
                <Text mobileVariant="h2" variant="h3" className="text-secondary! mb-3">
                    Co2
                </Text>
                <Text variant="small" className="mb-4">
                    {t('totalCo2Reduced')} (kg)
                </Text>

                <div className="flex gap-1">
                    <div className="flex border rounded-full py-1 px-3 gap-2.5">
                        <ElectronicsIcon className="w-full h-full" />
                        <Text className="text-[16px] font-bold! text-black!">
                            {co2Electronics}
                        </Text>
                    </div>
                    <div className="flex border rounded-full py-1 px-3 gap-2.5">
                        <FoodIcon className="w-full h-full" />
                        <Text className="text-[16px] font-bold! text-black!">
                            {co2Food}
                        </Text>
                    </div>
                    <div className="flex border rounded-full py-1 px-3 gap-2.5">
                        <TextileIcon className="w-full h-full" />
                        <Text className="text-[16px] font-bold! text-black!">
                            {co2Textile}
                        </Text>
                    </div>
                    <div className="flex border rounded-full py-1 px-3 gap-2.5">
                        <PackagingIcon className="w-full h-full" />
                        <Text className="text-[16px] font-bold! text-black!">
                            {co2Packaging}
                        </Text>
                    </div>
                </div>
            </div>
            <div className="shadow-5 rounded-2xl bg-white border flex flex-col items-center justify-center aspect-square h-full">
                <FlameIcon className="size-8" />
                <Text variant="small" className="mt-3 mb-4">
                    {t('profile:maxStreaks')}
                </Text>
                <div className="rounded-full border px-6 py-1 bg-white border-super-light-grey">
                    <Text className="leading-0 text-black!">{maxStreak}</Text>
                </div>
            </div>
            <div className="shadow-5 rounded-2xl bg-white border flex flex-col items-center justify-center aspect-square h-full">
                <MedalIcon className="size-8" />
                <Text variant="small" className="mt-3 mb-4">
                    {t('profile:badgesEarned')}
                </Text>
                <div className="rounded-full border px-6 py-1 bg-white border-super-light-grey">
                    <Text className="leading-0 text-black!">{earnedCount}</Text>
                </div>
            </div>
        </div>
    )
}
