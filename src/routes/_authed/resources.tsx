import { Link, Outlet, createFileRoute, useLocation } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import ArrowRightIcon from '@/assets/icons/arrow-right.svg?react'
import { Text } from '@/components/atoms/Text'

export const Route = createFileRoute('/_authed/resources')({
  component: ResourcesLayout,
})

function ResourcesLayout() {
  const { t } = useTranslation('resources')
  const location = useLocation()

  const isResourcesIndex =
    location.pathname === '/resources' || location.pathname === '/resources/'

  if (!isResourcesIndex) {
    return <Outlet />
  }

  return (
    <div className="flex flex-col px-4 md:px-18 pt-12 md:pt-18 max-md:mb-4">
      <Text variant="h1" className="text-black! mb-2.5">
        {t('resources')}
      </Text>

      <Text className="mb-12 md:mb-6">{t('resourcesDescription')}</Text>

      <div className="flex flex-col gap-4">
        <Link to="/resources/map" className="shadow-5 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-12 max-md:px-1">
            <Text variant="h4" className="text-primary!">
              {t('mapResourcesTitle')}
            </Text>
            <ArrowRightIcon className="text-primary size-6" />
          </div>
          <div className="max-md:bg-super-light-grey rounded-xl max-md:p-2.5">
            <Text>{t('mapDescription')}</Text>
          </div>
        </Link>

        <Link
          to="/resources/habits/{-$challengeId}"
          className="shadow-5 p-5 rounded-2xl"
        >
          <div className="flex items-center justify-between mb-12 max-md:px-1">
            <Text variant="h4" className="text-primary!">
              {t('habitTracker')}
            </Text>
            <ArrowRightIcon className="text-primary size-6" />
          </div>
          <div className="max-md:bg-super-light-grey rounded-xl max-md:p-2.5">
            <Text>{t('habitTrackerDescription')}</Text>
          </div>
        </Link>

        <Link to="/resources/ile" className="shadow-5 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-12 max-md:px-1">
            <Text variant="h4" className="text-primary!">
              {t('ile')}
            </Text>
            <ArrowRightIcon className="text-primary size-6" />
          </div>
          <div className="max-md:bg-super-light-grey rounded-xl max-md:p-2.5">
            <Text>{t('ileDescription')}</Text>
          </div>
        </Link>

        <Link to="/resources/utilities" className="shadow-5 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-12 max-md:px-1">
            <Text variant="h4" className="text-primary!">
              {t('utilities')}
            </Text>
            <ArrowRightIcon className="text-primary size-6" />
          </div>
          <div className="max-md:bg-super-light-grey rounded-xl max-md:p-2.5">
            <Text>{t('utilitiesDescription')}</Text>
          </div>
        </Link>

        <Link to="/resources/learning" className="shadow-5 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-12 max-md:px-1">
            <Text variant="h4" className="text-primary!">
              {t('learningMaterials')}
            </Text>
            <ArrowRightIcon className="text-primary size-6" />
          </div>
          <div className="max-md:bg-super-light-grey rounded-xl max-md:p-2.5">
            <Text>{t('learningMaterialsDescription')}</Text>
          </div>
        </Link>

        <Link to="/resources/faq" className="shadow-5 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-12 max-md:px-1">
            <Text variant="h4" className="text-primary!">
              {t('faq')}
            </Text>
            <ArrowRightIcon className="text-primary size-6" />
          </div>
          <div className="max-md:bg-super-light-grey rounded-xl max-md:p-2.5">
            <Text>{t('faqDescription')}</Text>
          </div>
        </Link>
      </div>
    </div>
  )
}