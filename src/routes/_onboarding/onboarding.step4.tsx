import { createFileRoute, useMatches, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { updateUserAttributes } from 'aws-amplify/auth'
import { useTranslation } from 'react-i18next'

import type { IconName } from '@/components/atoms/Icon'

import { Button } from '@/components/atoms/Button'
import { Icon } from '@/components/atoms/Icon'
import { Text } from '@/components/atoms/Text'
import { amplifyClient } from '@/utils/amplifyClient'

export const Route = createFileRoute('/_onboarding/onboarding/step4')({
  component: Onboardingstep4,
})

function CountrySelect({
  name,
  icon,
  selected,
  onSelect,
}: {
  name: string
  icon: IconName
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      onClick={onSelect}
      className={`relative flex w-full items-center justify-center border rounded-full p-2 transition-colors ${selected ? 'bg-accent' : 'bg-white'
        }`}
    >
      <Icon name={icon} size={28} className="absolute left-2 rounded-full" />
      {name}
    </button>
  )
}

function Onboardingstep4() {
  const { t } = useTranslation(['onboarding', 'common'])
  const matches = useMatches()
  const context = matches[0].context
  const [selected, setSelected] = useState<number>(0)
  const [isLoading, setIsLoading] = useState(false)

  const countries = [
    {
      name: t('onboarding:step4.countries.United Kingdom'),
      icon: 'gb',
      value: 'gb',
    },
    { name: t('onboarding:step4.countries.Norway'), icon: 'no', value: 'no' },
    { name: t('onboarding:step4.countries.Germany'), icon: 'de', value: 'de' },
    { name: t('onboarding:step4.countries.Latvia'), icon: 'lv', value: 'lv' },
  ] as Array<{
    name: string
    icon: IconName
    value: string
  }>

  const router = useRouter()

  const handleSetCountry = async () => {
    console.log('🚀 Step4 START')

    setIsLoading(true)
    const selectedCountry = countries[selected].value

    try {
      console.log('👉 Selected country:', selectedCountry)
      console.log('👉 User ID:', context.userId)

      // 1. Update Cognito attribute
      console.log('📡 Updating Cognito attributes...')
      await updateUserAttributes({
        userAttributes: {
          'custom:country': selectedCountry,
        },
      })
      console.log('✅ Cognito updated')

      sessionStorage.setItem('selectedCountry', selectedCountry)

      // 2. Update UserProfile
      console.log('📡 Updating UserProfile...')
      const { errors: profileUpdateErrors } =
        await amplifyClient.models.UserProfile.update({
          id: context.userId,
          country: selectedCountry,
        })

      if (profileUpdateErrors?.length) {
        console.error('❌ UserProfile update failed:', profileUpdateErrors)
      } else {
        console.log('✅ UserProfile updated')
      }

      // 3. Fetch ContentTask
      console.log('📡 Fetching ContentTask E000...')
      const { data: task, errors: taskErrors } =
        await amplifyClient.models.ContentTask.get({
          code: 'E000',
          country: selectedCountry,
        })

      if (taskErrors?.length) {
        console.error('❌ ContentTask fetch failed:', taskErrors)
      }

      console.log('📦 ContentTask result:', task)

      if (!task) {
        console.error('🚨 NO TASK FOUND → this is likely your issue')
        return
      }

      // 4. Create PersonalTask
      console.log('📡 Creating PersonalTask...')
      const { data: personalTask, errors: personalTaskErrors } =
        await amplifyClient.models.PersonalTask.create({
          ownerId: context.userId,
          taskName: task.taskName,
          steps: task.steps,
          taskCode: 'E000',
          createdAt: new Date().toISOString(),
        })

      if (personalTaskErrors?.length) {
        console.error('❌ PersonalTask creation failed:', personalTaskErrors)
        return
      }

      console.log('✅ PersonalTask created:', personalTask)

      if (!personalTask?.id) {
        console.error('🚨 PersonalTask has NO ID')
        return
      }

      // 5. Create PersonalTaskProgress
      console.log('📡 Creating PersonalTaskProgress...')
      const { data: progress, errors: progressErrors } =
        await amplifyClient.models.PersonalTaskProgress.create({
          userId: context.userId,
          personalTaskId: personalTask.id,
          completedSteps: 0,
          completed: false,
          startedAt: new Date().toISOString(),
        })

      if (progressErrors?.length) {
        console.error('❌ Progress creation failed:', progressErrors)
        return
      }

      console.log('✅ PersonalTaskProgress created:', progress)

      console.log('🎉 ALL DONE SUCCESSFULLY')
    } catch (err) {
      console.error('🔥 STEP 4 CRASHED:', err)
    } finally {
      setIsLoading(false)
    }

    router.navigate({ to: '/onboarding/step5' })
  }

  return (
    <>
      <Text variant="h1" className="text-center text-black!">
        {t('onboarding:step4.title')}
      </Text>

      <div className="flex flex-col px-4 gap-3 md:px-12 md:py-14 md:shadow-5 rounded-2xl max-w-[800px] md:mx-8">
        <Text variant="h3" className="text-center mb-6 text-black!">
          {t('onboarding:step4.description')}
        </Text>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {countries.map(({ name, icon }, index) => (
            <CountrySelect
              key={name}
              name={name}
              icon={icon}
              selected={selected == index}
              onSelect={() => setSelected(index)}
            />
          ))}
        </div>
      </div>

      <Button
        onClick={handleSetCountry}
        className="md:w-72"
        disabled={isLoading}
      >
        {t('common:continue')}
      </Button>
    </>
  )
}
