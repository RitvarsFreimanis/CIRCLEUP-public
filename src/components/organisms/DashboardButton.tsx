import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'

export function DashboardButton({
  id,
  close = false,
}: {
  id: string
  close?: boolean
}) {
  const { t } = useTranslation('challenges')

  return (
    <Link
      to={close ? '/challenges/$id/nodes/start' : '/challenges/$id/dashboard'}
      params={{ id }}
      preload={false}
      disabled={!id}
      className="block"
    >
      <div className="flex flex-col items-center justify-center py-3 px-4 border-t border-gray-200 bg-white hover:bg-gray-50 transition-colors">
        <span className="text-xs md:text-sm font-medium text-primary mb-1">
          {close ? t('myChallengeOverviewClose') : t('myChallengeOverview')}
        </span>

        <div
          className={`w-5 h-5 border-r-2 border-b-2 border-primary transform transition-transform duration-300 ${close ? '-rotate-135' : 'rotate-45'
            }`}
        />
      </div>
    </Link>
  )
}