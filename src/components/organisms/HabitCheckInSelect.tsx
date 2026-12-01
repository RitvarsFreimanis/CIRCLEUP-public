import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Text } from '@/components/atoms/Text'

export interface HabitCheckInChoice {
  id: string
  occurredAt: string
}
export function HabitCheckInSelect({
  checkIns,
  selectedId,
  disabled = false,
  placeholder,
  forceVisible = false,
  onChange,
}: {
  checkIns: HabitCheckInChoice[]
  selectedId: string
  disabled?: boolean
  placeholder?: string
  forceVisible?: boolean
  onChange: (id: string) => void
}) {
  const { t, i18n } = useTranslation('experience')
  const id = useId()
  if (!forceVisible && checkIns.length < 2) return null
  return (
    <div className="space-y-2">
      <Text as="label" variant="ui-label" htmlFor={id}>
        {t('unifiedLca.chooseCheckIn')}
      </Text>
      <select
        id={id}
        value={selectedId}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full rounded-xl border bg-white px-3 text-sm disabled:opacity-60"
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {checkIns.map((item) => (
          <option key={item.id} value={item.id}>
            {new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, {
              dateStyle: 'medium',
              timeStyle: 'short',
            }).format(new Date(item.occurredAt))}
          </option>
        ))}
      </select>
    </div>
  )
}
