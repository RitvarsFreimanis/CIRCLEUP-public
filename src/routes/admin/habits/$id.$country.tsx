import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { ChevronLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import type { TimeUnit } from '@/utils/timeConversions'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/Select.tsx'
import { amplifyClient } from '@/utils/amplifyClient'
import { useUpdateHabit } from '@/hooks/useHabits'
import {
  TIME_CONVERSIONS,
  bestUnitForSeconds,
  secondsToUnit,
  unitToSeconds,
} from '@/utils/timeConversions'

export const Route = createFileRoute('/admin/habits/$id/$country')({
  component: HabitEditor,
})

function HabitEditor() {
  const navigate = useNavigate()
  const { id, country } = Route.useParams()
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    timesToCheckIn: 30,
    secondsBetweenCheckIn: 86400,
  })
  const [timeValue, setTimeValue] = useState(1)
  const [timeUnit, setTimeUnit] = useState<TimeUnit>('days')
  const [saving, setSaving] = useState(false)

  const updateHabit = useUpdateHabit()

  const {
    data: habit,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['admin-habit', id, country],
    queryFn: async () => {
      const { data } = await amplifyClient.models.Habit.get({ id })
      return data || null
    },
  })

  useEffect(() => {
    if (habit) {
      const seconds = habit.secondsBetweenCheckIn || 86400
      const { value, unit } = bestUnitForSeconds(seconds)

      setFormData({
        title: habit.title || '',
        description: habit.description || '',
        timesToCheckIn: habit.timesToCheckIn || 30,
        secondsBetweenCheckIn: seconds,
      })
      setTimeValue(value)
      setTimeUnit(unit)
    }
  }, [habit])

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      secondsBetweenCheckIn: unitToSeconds(timeValue, timeUnit),
    }))
  }, [timeValue, timeUnit])

  const handleSave = async () => {
    setSaving(true)
    try {
      await updateHabit.mutateAsync({
        id,
        title: formData.title,
        description: formData.description,
        timesToCheckIn: formData.timesToCheckIn,
        secondsBetweenCheckIn: formData.secondsBetweenCheckIn,
      })
      toast.success('Habit updated successfully')
      await refetch()
    } catch (e: any) {
      console.error(e)
      toast.error(e.message || 'Failed to update habit')
    } finally {
      setSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="text-center">Loading...</div>
      </div>
    )
  }

  if (!habit) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="text-center text-red-600">
          Habit not found for ID: {id} and country: {country}
        </div>
      </div>
    )
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-6">
        <Link
          to="/admin/habits"
          className="inline-flex items-center text-blue-600 hover:text-blue-800 mb-4"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Habits
        </Link>
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-2xl font-bold">Edit Habit</h2>
            <p className="text-gray-500 text-sm mt-1">
              ID: {id} | Country: {country.toUpperCase()}
            </p>
          </div>
          <Button
            onClick={handleSave}
            disabled={saving || !formData.title}
            className="w-fit"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow border p-6 space-y-6">
        <div className="space-y-2">
          <Text as="label" variant="small" className="font-bold text-gray-700">
            Title
          </Text>
          <Input
            value={formData.title}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, title: e.target.value }))
            }
            placeholder="Habit title"
          />
          <Text variant="small" className="text-gray-500">
            The name of the habit that users will see
          </Text>
        </div>

        <div className="space-y-2">
          <Text as="label" variant="small" className="font-bold text-gray-700">
            Description
          </Text>
          <textarea
            value={formData.description}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, description: e.target.value }))
            }
            placeholder="Describe what this habit involves..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-y min-h-[80px]"
          />
          <Text variant="small" className="text-gray-500">
            A brief description of the habit (optional)
          </Text>
        </div>

        <div className="space-y-2">
          <Text as="label" variant="small" className="font-bold text-gray-700">
            Time Between Check-ins
          </Text>
          <div className="flex gap-3">
            <div className="flex-1">
              <Input
                type="number"
                value={timeValue}
                onChange={(e) => setTimeValue(parseInt(e.target.value) || 1)}
                min={1}
                placeholder="1"
              />
            </div>
            <div className="w-32">
              <Select
                value={timeUnit}
                onValueChange={(v) => setTimeUnit(v as TimeUnit)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hours">Hours</SelectItem>
                  <SelectItem value="days">Days</SelectItem>
                  <SelectItem value="weeks">Weeks</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Text variant="small" className="text-gray-500">
            Minimum time between check-ins (
            {formData.secondsBetweenCheckIn.toLocaleString()} seconds)
          </Text>
        </div>
      </div>
    </div>
  )
}
