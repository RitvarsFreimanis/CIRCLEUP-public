import { createFileRoute, useMatches, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { fetchUserAttributes } from 'aws-amplify/auth'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { amplifyClient } from '@/utils/amplifyClient'

export const Route = createFileRoute('/_onboarding/onboarding/step3')({
  component: OnboardingStep3,
})

function OnboardingStep3() {
  const { t } = useTranslation(['onboarding', 'common'])
  const themes = ['Textile', 'Packaging', 'Food', 'Electronics']
  const [selected, setSelected] = useState<Array<string>>([])
  const [isLoading, setIsLoading] = useState(false)

  const router = useRouter()
  const matches = useMatches()
  const context = matches[0].context

  const toggleTheme = (theme: string) => {
    if (theme === 'I want to live more circular in general') {
      setSelected([theme])
    } else {
      const cleaned = selected.includes(
        'I want to live more circular in general',
      )
        ? []
        : selected

      if (cleaned.includes(theme)) {
        setSelected(cleaned.filter((t) => t !== theme))
      } else {
        setSelected([...cleaned, theme])
      }
    }
  }

  const isSelected = (theme: string) => selected.includes(theme)

  const handleContinue = async () => {
    setIsLoading(true)

    let updated = false
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt > 0) await new Promise((r) => setTimeout(r, 1500))
      const { errors } = await amplifyClient.models.UserProfile.update({
        id: context.userId,
        interests: selected,
      })
      if (!errors?.length) {
        updated = true
        break
      }
    }

    if (!updated) {
      // Lambda may have failed to create the UserProfile — create it now
      const attrs = await fetchUserAttributes()
      const { errors: createErrors } =
        await amplifyClient.models.UserProfile.create({
          id: context.userId,
          name: attrs.nickname || context.userId,
          interests: selected,
        })
      if (createErrors?.length) {
        // Lambda created it during retries — just update now
        await amplifyClient.models.UserProfile.update({
          id: context.userId,
          interests: selected,
        })
      }
    }

    setIsLoading(false)
    router.navigate({ to: '/onboarding/step4' })
  }

  return (
    <>
      <Text variant="h1" className="text-center text-black!">
        {t('onboarding:step3.title')}
      </Text>

      <div className="flex flex-col px-4 gap-3 md:px-12 md:py-14 md:shadow-5 rounded-2xl md:w-[670px] md:mx-8">
        <Text variant="h3" className="text-center text-black! mb-6">
          {t('onboarding:step3.selectInterests')}
        </Text>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5 w-full">
          {themes.map((title) => (
            <Select
              key={title}
              title={t(`onboarding:step3.themes.${title}`)}
              selected={isSelected(title)}
              onClick={() => toggleTheme(title)}
            />
          ))}
          <div className="col-span-2 md:col-span-4">
            <Select
              title={t('onboarding:step3.circularLiving')}
              selected={isSelected('I want to live more circular in general')}
              onClick={() =>
                toggleTheme('I want to live more circular in general')
              }
            />
          </div>
        </div>
      </div>

      <div className="bottom-11 w-full px-11 flex justify-center">
        <Button
          onClick={handleContinue}
          className="md:w-72"
          disabled={selected.length === 0 || isLoading}
        >
          {isLoading ? t('common:saving') : t('common:continue')}
        </Button>
      </div>
    </>
  )
}

function Select({
  title,
  selected,
  onClick,
}: {
  title: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full rounded-full border py-4 transition-all duration-300 cursor-pointer ${
        selected ? 'bg-accent' : 'bg-white '
      }`}
    >
      <Text
        variant="body"
        className="text-center whitespace-nowrap  text-black!"
      >
        {title}
      </Text>
    </button>
  )
}
