import { useTranslation } from 'react-i18next'
import { Text } from '@/components/atoms/Text'

interface CompletedTaskIndicatorProps {
  completedTasks: number
  totalTasks: number
}

export const CompletedTaskIndicator = ({
  completedTasks,
  totalTasks,
}: CompletedTaskIndicatorProps) => {
  const { t } = useTranslation('challenges')
  return (
    <div className="w-full border rounded-[10px] flex justify-between overflow-hidden bg-white z-10 max-w-[340px]">
      <div className="py-3 px-4">
        <Text variant="ui-label" className="text-black!">
          {t('completedTasks')}
        </Text>
      </div>
      <div className="bg-orange px-4 py-2.5">
        <Text className="text-white! font-bold!">
          {completedTasks}/{totalTasks}
        </Text>
      </div>
    </div>
  )
}
