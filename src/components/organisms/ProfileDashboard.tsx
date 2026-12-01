import { Link, useMatches } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pencil } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { ProgressDashboard } from '@/components/organisms/ProgressDashboard'
import { ProfileHousehold } from '@/components/organisms/ProfileHousehold'
import { ProfileSmartBins } from '@/components/organisms/ProfileSmartBins'
import { ProfilePreviews } from '@/components/organisms/ProfilePreviews'
import { useUserProfile } from '@/hooks/useUserProfile'
import { useProfilePersonalTasks } from '@/hooks/useProfileDashboardData'
import { co2Summary, personalTaskSummary } from '@/utils/profileDashboard'
import { translateCategory } from '@/utils/categoryTranslation'
import FoodIcon from '@/assets/icons/food.svg?react'
import PackagingIcon from '@/assets/icons/packaging.svg?react'
import TextileIcon from '@/assets/icons/textile.svg?react'
import ElectronicsIcon from '@/assets/icons/electronics.svg?react'

const icons = { Food: FoodIcon, Packaging: PackagingIcon, Textile: TextileIcon, Electronics: ElectronicsIcon }

export function ProfileDashboard() {
  const { t } = useTranslation(['profile', 'common'])
  const matches = useMatches()
  const { userId, userCountry } = matches[0].context
  const country = userCountry || ''
  const { data: profiles, isLoading } = useUserProfile({ filter: { id: userId } })
  const user = profiles?.[0]
  const personal = useProfilePersonalTasks(userId)
  const [co2Open, setCo2Open] = useState(false)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const summary = useMemo(() => personalTaskSummary(personal.data?.tasks || [], personal.data?.progress || [], userId, {
    personal: t('profile:dashboard.personalTask', { defaultValue: 'Personal task' }),
    assigned: t('profile:dashboard.assignedTask', { defaultValue: 'Assigned task' }),
  }, now), [personal.data, userId, t, now])
  const impact = user ? co2Summary(user) : undefined
  const savedIds = (user?.savedPosts || []).filter((id): id is string => typeof id === 'string')
  const number = (value: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value)

  return (
    <>
      <ProgressDashboard profile={{
        totalCo2: impact?.total,
        onOpenCo2: () => setCo2Open(true),
        personalActions: summary.actions,
        personalTasksDone: summary.done,
        personalTasksLoading: personal.isPending,
        personalTasksError: personal.isError,
        onRetryPersonalTasks: () => { void personal.refetch() },
        beforeProgress: <>
          <div className="flex items-center justify-between gap-3 px-1">
            <p className="text-sm font-medium text-gray-600">{user?.name}</p>
            <Link to="/profile/edit" className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary"><Pencil className="size-3.5" />{t('profile:dashboard.editProfile', { defaultValue: 'Edit profile' })}</Link>
          </div>
          <ProfileHousehold userId={userId} country={country} householdId={user?.householdId} loadingProfile={isLoading} />
          <ProfileSmartBins householdId={user?.householdId} loadingProfile={isLoading} />
        </>,
        afterAchievements: <ProfilePreviews userId={userId} savedIds={savedIds} />,
      }} />

      <Dialog open={co2Open} onOpenChange={setCo2Open}>
        <DialogContent className="p-5 sm:max-w-md">
          <DialogTitle>{t('profile:totalCo2Reduced')} (kg)</DialogTitle>
          <p className="text-center text-3xl font-bold text-primary">{number(impact?.total || 0)} kg CO₂</p>
          <div className="grid grid-cols-2 gap-3">
            {impact?.domains.map(domain => {
              const Icon = icons[domain.category as keyof typeof icons]
              return <div key={domain.category} className="flex flex-col items-center gap-2 rounded-xl border border-gray-100 bg-gray-50 p-4 text-center">
                <Icon className="size-8 text-primary" /><span className="text-sm text-gray-500">{t(translateCategory(domain.category))}</span>
                <strong className="text-lg text-black">{number(domain.value)} kg</strong>
              </div>
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
