import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import { Text } from '@/components/atoms/Text'

export const ChallengeTimeLeft = ({ endTime }: { endTime: string }) => {
  const { t } = useTranslation('challenges')
  const [countdown, setCountdown] = useState<string>('')

  useEffect(() => {
    const timeLeft = new Date(endTime).getTime()

    const updateCountdown = () => {
      const now = Date.now()
      const diff = timeLeft - now

      if (diff <= 0) {
        setCountdown('00:00:00')
        return
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24))
      const hours = Math.floor(
        (diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
      )
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
      const seconds = Math.floor((diff % (1000 * 60)) / 1000)

      setCountdown(
        `${days.toString().padStart(2, '0')}d:${hours.toString().padStart(2, '0')}h:${minutes
          .toString()
          .padStart(2, '0')}m:${seconds.toString().padStart(2, '0')}s`,
      )
    }

    updateCountdown()
    const interval = setInterval(updateCountdown, 1000)
    return () => clearInterval(interval)
  }, [endTime])

  return (
    <div className="bg-white rounded-full py-[5px] pl-3.5 pr-1 gap-2.5 flex items-center justify-center shadow-9 flex-wrap">
      <Text variant="secondary-small" className="text-black!" as="div">
        {t('timeLeftForChallenge')}
      </Text>
      <div className="rounded-full px-2.5 py-[5px] bg-bright-grey">
        <Text variant="ui-label" className="text-primary!">
          {countdown}
        </Text>
      </div>
    </div>
  )
}
