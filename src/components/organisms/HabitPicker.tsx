import { Check, Clock3, Sprout } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { HabitWithProgress } from '@/hooks/useHabits'
import { richText } from '@/utils/experience'

export function HabitPicker({ habits, selectedId, onSelect }: {
  habits: HabitWithProgress[]
  selectedId: string
  onSelect: (id: string) => void
}) {
  const { t, i18n } = useTranslation('experience')
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {habits.map((habit) => {
        const selected = selectedId === habit.id
        const hours = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 1 })
          .format((habit.secondsBetweenCheckIn || 86400) / 3600)
        return (
          <button
            key={habit.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(habit.id)}
            className={`flex flex-col items-start rounded-2xl border-2 p-4 text-left transition-colors ${selected ? 'border-primary bg-teal-50' : 'border-gray-100 bg-white hover:border-primary/40'}`}
          >
            <span className="mb-3 flex w-full items-center justify-between">
              <Sprout aria-hidden="true" className="size-7 text-primary" />
              {selected && <Check aria-hidden="true" className="size-5 text-primary" />}
            </span>
            <strong className="text-sm text-[#294e3d]">{habit.title}</strong>
            <span className={`mt-2 text-sm leading-relaxed text-gray-600 ${selected ? '' : 'line-clamp-3'}`}>
              {richText(habit.description)}
            </span>
            <span className="mt-4 flex items-center gap-1.5 text-xs text-gray-500">
              <Clock3 aria-hidden="true" className="size-3.5 shrink-0" />
              {t('habitRefresh.interval', { hours })}
            </span>
          </button>
        )
      })}
    </div>
  )
}
