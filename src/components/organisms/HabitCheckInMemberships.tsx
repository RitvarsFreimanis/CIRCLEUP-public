import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Text } from '@/components/atoms/Text'
import { useUpdateHabitChallengeSlot } from '@/hooks/useHabitChallengeSlots'
export function HabitCheckInMemberships({
  memberships,
  checkInId,
  reportVersion,
  disabled = false,
  onBusyChange,
}: {
  memberships: any[]
  checkInId: string
  reportVersion: number
  disabled?: boolean
  onBusyChange?: (busy: boolean) => void
}) {
  const { t } = useTranslation('experience')
  const update = useUpdateHabitChallengeSlot()
  const [choices, setChoices] = useState<Record<string, number>>({})
  useEffect(() => {
    onBusyChange?.(update.isPending)
    return () => onBusyChange?.(false)
  }, [update.isPending, onBusyChange])
  if (!memberships.length) return null
  const toggle = async (m: any, included: boolean, index: number) => {
    try {
      await update.mutateAsync({
        challengeId: m.challengeId,
        slotIndex: included ? index : m.includedIndex,
        checkInId: included ? checkInId : null,
        expectedVersion: m.version,
        ...(included ? { expectedReportVersion: reportVersion } : {}),
      })
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t('habitSavings.loadFailed'),
      )
    }
  }
  return (
    <section className="space-y-3 rounded-2xl bg-gray-50 p-4">
      <Text as="h3" variant="ui-label" className="font-semibold">
        {t('habitSlots.membershipTitle')}
      </Text>
      <Text variant="small" className="leading-relaxed">
        {t('habitSlots.membershipHelp')}
      </Text>
      {memberships.map((m) => {
        const included = m.includedIndex !== null
        const index =
          choices[m.challengeId] ??
          m.slots.find((slot: any) => !slot.checkInId)?.index ??
          [...m.slots].reverse().find((slot: any) => !slot.manual)?.index ??
          0
        return (
          <div
            key={m.challengeId}
            className="space-y-2 rounded-xl border bg-white p-3"
          >
            <Text
              as="label"
              variant="small"
              className="flex min-h-11 items-start gap-3"
            >
              <input
                type="checkbox"
                checked={included}
                disabled={disabled || update.isPending || m.locked}
                onChange={(event) => {
                  void toggle(m, event.target.checked, index)
                }}
                className="mt-1 size-5 shrink-0 accent-teal-700"
              />
              <Text as="span" variant="small" className="leading-relaxed">
                {m.title}
                <Text
                  as="span"
                  variant="small"
                  className="mt-1 block text-gray-500"
                >
                  {t('habitSlots.progress', {
                    done: m.completed,
                    total: m.required,
                  })}
                </Text>
              </Text>
            </Text>
            {!included && m.required > 1 && !m.locked && (
              <select
                aria-label={t('habitSlots.membershipSlot', {
                  challenge: m.title,
                })}
                value={index}
                disabled={disabled || update.isPending}
                onChange={(event) =>
                  setChoices({
                    ...choices,
                    [m.challengeId]: Number(event.target.value),
                  })
                }
                className="min-h-11 w-full rounded-xl border bg-white px-3 text-sm"
              >
                {m.slots.map((slot: any) => (
                  <option key={slot.index} value={slot.index}>
                    {t('habitSlots.occurrence', { number: slot.index + 1 })}
                    {slot.checkInId ? ` · ${t('habitSlots.replace')}` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>
        )
      })}
    </section>
  )
}
