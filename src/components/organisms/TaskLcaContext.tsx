import { Text } from '@/components/atoms/Text'
import { useTranslation } from 'react-i18next'
import type { TaskLcaSource } from '@/utils/taskLcaStatus'
export function TaskLcaContext({
  task,
  pending = false,
}: {
  task?: TaskLcaSource
  pending?: boolean
}) {
  const { t } = useTranslation('experience')
  const instructions = task?.description?.trim()
  return (
    <section className="w-full rounded-2xl bg-[#f4f7d5] p-4 space-y-3">
      {task && (
        <Text as="h2" variant="ui-label" className="font-semibold text-black">
          {task.title}
        </Text>
      )}
      <Text
        as="p"
        variant="small"
        className="whitespace-pre-wrap leading-relaxed text-gray-800"
      >
        {instructions ||
          t(
            task?.tutorial
              ? 'unifiedLca.habitGuidance'
              : task || pending
                ? 'taskLca.noInstructions'
                : 'taskLca.generalEditing',
          )}
      </Text>
    </section>
  )
}
