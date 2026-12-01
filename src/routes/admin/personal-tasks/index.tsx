import { useMutation } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'
import { amplifyClient } from '@/utils/amplifyClient'

export const Route = createFileRoute('/admin/personal-tasks/')({
  component: PersonalTasksAdmin,
})

function PersonalTasksAdmin() {
  const [localTaskCode, setLocalTaskCode] = useState('')
  const [localStartDate, setLocalStartDate] = useState('')
  const [localEndDate, setLocalEndDate] = useState('')

  const assignMutation = useMutation({
    mutationFn: async ({
      taskCode,
      startDate,
      endDate,
    }: {
      taskCode: string
      startDate?: string
      endDate?: string
    }) => {
      const { data: users, errors: userErrors } =
        await amplifyClient.models.UserProfile.list({
          filter: {
            country: { ne: null },
          },
          limit: 10000000,
        })

      if (userErrors) {
        throw new Error(userErrors[0].message)
      }

      const results = []
      for (const user of users) {
        if (!user.country) continue

        const { data: contentTask, errors: contentErrors } =
          await amplifyClient.models.ContentTask.get({
            code: taskCode,
            country: user.country,
          })

        if (contentErrors || !contentTask) {
          console.warn(
            `ContentTask ${taskCode} not found for country ${user.country}`,
          )
          continue
        }

        const { data: personalTask, errors: taskErrors } =
          await amplifyClient.models.PersonalTask.create({
            ownerId: user.id,
            taskName:
              contentTask.taskName || contentTask.headerTitle || taskCode,
            steps: contentTask.steps,
            createdAt: new Date().toISOString(),
            startDate: startDate
              ? new Date(startDate).toISOString()
              : undefined,
            endDate: endDate ? new Date(endDate).toISOString() : undefined,
            taskCode: taskCode,
            assignedByAdmin: true,
          })

        if (taskErrors || !personalTask) {
          console.error(
            `Failed to create PersonalTask for user ${user.id}:`,
            taskErrors,
          )
          continue
        }

        const { errors: progressErrors } =
          await amplifyClient.models.PersonalTaskProgress.create({
            userId: user.id,
            personalTaskId: personalTask.id,
            completedSteps: 0,
            completed: false,
            startedAt: new Date().toISOString(),
          })

        if (progressErrors) {
          console.error(
            `Failed to create PersonalTaskProgress for user ${user.id}:`,
            progressErrors,
          )
        }

        results.push({ userId: user.id, success: true })
      }

      return results
    },
    onSuccess: (results) => {
      toast.success(`Task broadcast to ${results.length} users`)
      setLocalTaskCode('')
      setLocalStartDate('')
      setLocalEndDate('')
    },
    onError: (error) => {
      toast.error('Failed to broadcast task', {
        description: error instanceof Error ? error.message : 'Unknown error',
      })
    },
  })

  const handleBroadcast = () => {
    if (!localTaskCode) {
      toast.error('Please enter a task code')
      return
    }

    assignMutation.mutate({
      taskCode: localTaskCode,
      startDate: localStartDate || undefined,
      endDate: localEndDate || undefined,
    })
  }

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <div className="mb-10">
        <h2 className="text-3xl font-black tracking-tight">
          Broadcast Personal Task
        </h2>
        <Text variant="body" className="text-gray-500">
          Send a task to all users (optionally with a start date and/or end
          date)
        </Text>
      </div>

      <div className="bg-white rounded-xl shadow-sm border p-6">
        <div className="space-y-4">
          <div className="space-y-1">
            <Text
              as="label"
              variant="small"
              className="text-gray-400 uppercase font-bold"
            >
              Task Code
            </Text>
            <Input
              value={localTaskCode}
              onChange={(e) => setLocalTaskCode(e.target.value)}
              placeholder="e.g. E000"
            />
          </div>
          <div className="space-y-1">
            <Text
              as="label"
              variant="small"
              className="text-gray-400 uppercase font-bold"
            >
              Start Date (Optional)
            </Text>
            <input
              type="datetime-local"
              value={localStartDate}
              onChange={(e) => setLocalStartDate(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm"
            />
            <Text variant="small" className="text-gray-400">
              Leave empty for immediate visibility
            </Text>
          </div>
          <div className="space-y-1">
            <Text
              as="label"
              variant="small"
              className="text-gray-400 uppercase font-bold"
            >
              End Date (Optional)
            </Text>
            <input
              type="datetime-local"
              value={localEndDate}
              onChange={(e) => setLocalEndDate(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm"
            />
            <Text variant="small" className="text-gray-400">
              Leave empty for no expiration
            </Text>
          </div>
          <Button
            onClick={handleBroadcast}
            disabled={assignMutation.isPending || !localTaskCode}
            className="w-full"
          >
            {assignMutation.isPending ? 'Broadcasting...' : 'Broadcast Task'}
          </Button>
        </div>
      </div>
    </div>
  )
}
