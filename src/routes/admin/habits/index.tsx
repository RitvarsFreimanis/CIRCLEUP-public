import { Link, createFileRoute } from '@tanstack/react-router'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/atoms/Button'
import { Dialog, DialogContent, DialogFooter } from '@/components/atoms/Dialog'
import { Input } from '@/components/atoms/Input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/Select'
import { Text } from '@/components/atoms/Text'
import { useAllHabits, useCreateHabit, useDeleteHabit } from '@/hooks/useHabits'

const COUNTRIES = ['lv', 'gb', 'de', 'no']

export const Route = createFileRoute('/admin/habits/')({
  component: HabitsAdmin,
})

function HabitsAdmin() {
  const { data: allHabits, isLoading } = useAllHabits()
  const deleteHabit = useDeleteHabit()
  const createHabit = useCreateHabit()
  const [countryFilter, setCountryFilter] = useState('all')
  const [isCreating, setIsCreating] = useState(false)
  const [newCountry, setNewCountry] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [creating, setCreating] = useState(false)

  const filteredHabits =
    countryFilter === 'all'
      ? allHabits
      : allHabits?.filter((h) => h.country === countryFilter)

  const handleDelete = (id: string, country: string, title: string) => {
    if (
      !confirm(
        `Are you sure you want to delete "${title}" for ${country.toUpperCase()}?`,
      )
    )
      return

    deleteHabit.mutate(
      { id, country },
      {
        onSuccess: () => toast.success('Deleted successfully'),
        onError: () => toast.error('Failed to delete'),
      },
    )
  }

  const handleCreate = () => {
    setCreating(true)

    const habitId = crypto.randomUUID()

    createHabit.mutate(
      {
        id: habitId,
        country: newCountry,
        title: newTitle,
        description: newDescription,
      },
      {
        onSuccess: () => {
          toast.success('Habit created successfully')
          setIsCreating(false)
          setNewCountry('')
          setNewTitle('')
          setNewDescription('')
          setCreating(false)
        },
        onError: (error) => {
          toast.error('Failed to create habit')
          console.error('Create habit error:', error)
          setCreating(false)
        },
      },
    )
  }

  const openCreateDialog = () => {
    setNewCountry(countryFilter !== 'all' ? countryFilter : '')
    setIsCreating(true)
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold">Habits</h2>
          <p className="text-gray-500 text-sm">Manage habits per country.</p>
        </div>
        <Button onClick={openCreateDialog} className="h-10 w-fit">
          <Plus className="w-4 h-4 mr-2" /> Create New
        </Button>
      </div>

      <div className="mb-4">
        <Select value={countryFilter} onValueChange={setCountryFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="All countries" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All countries</SelectItem>
            {COUNTRIES.map((c) => (
              <SelectItem key={c} value={c}>
                {c.toUpperCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Dialog open={isCreating} onOpenChange={setIsCreating}>
        <DialogContent>
          <Text variant="h3" className="text-black!">
            New Habit
          </Text>
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-gray-400">
              Title
            </label>
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Title"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-gray-400">
              Description (Optional)
            </label>
            <textarea
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Describe what this habit involves..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-y min-h-[80px]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-gray-400">
              Country
            </label>
            <Select value={newCountry} onValueChange={setNewCountry}>
              <SelectTrigger>
                <SelectValue placeholder="Select country" />
              </SelectTrigger>
              <SelectContent>
                {COUNTRIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c.toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              onClick={handleCreate}
              disabled={creating || !newCountry || !newTitle}
              className="flex-1"
            >
              {creating ? 'Creating...' : 'Create Habit'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setIsCreating(false)}
              className="px-6 w-auto"
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="bg-white rounded-lg shadow border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-3">Title</th>
                <th className="px-6 py-3">Country</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={3} className="px-6 py-4 text-center">
                    Loading...
                  </td>
                </tr>
              )}
              {!isLoading &&
                (!filteredHabits || filteredHabits.length === 0) && (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-6 py-4 text-center text-gray-500"
                    >
                      No habits created yet.
                    </td>
                  </tr>
                )}
              {filteredHabits?.map((habit) => {
                return (
                  <tr
                    key={`${habit.id}-${habit.country}`}
                    className="group bg-white border-b hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <span className="font-medium">{habit.title}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-mono text-xs font-semibold bg-gray-100 px-1.5 py-0.5 rounded uppercase">
                        {habit.country}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end items-center gap-2">
                        <Link
                          to="/admin/habits/$id/$country"
                          params={{
                            id: habit.id,
                            country: habit.country,
                          }}
                          className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          Edit
                        </Link>
                        <Button
                          variant="tertriary"
                          onClick={() =>
                            handleDelete(habit.id, habit.country, habit.title)
                          }
                          className="h-8 w-8 p-0 text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                          title="Delete Habit"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
