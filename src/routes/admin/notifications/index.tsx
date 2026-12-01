import { useMutation } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Send } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/Select'
import { amplifyClient } from '@/utils/amplifyClient'

export const Route = createFileRoute('/admin/notifications/')({
  component: NotificationsPage,
})

type SendMode = 'all' | 'user' | 'country'

const COUNTRIES = ['lv', 'gb', 'de', 'no']
// e1d9b0fe-c0d1-70bf-e45d-699bc936950d
function NotificationsPage() {
  const [mode, setMode] = useState<SendMode>('all')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [selectedUserId, setSelectedUserId] = useState('')
  const [selectedCountry, setSelectedCountry] = useState('')

  const sendToUserMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUserId || !title || !body) {
        throw new Error('User, title, and body are required')
      }

      const result = await amplifyClient.mutations.sendNotification({
        userId: selectedUserId,
        title,
        body,
      })

      if (result.errors || !result.data?.success) {
        throw new Error(
          result.data?.error ||
            result.errors?.[0]?.message ||
            'Failed to send notification',
        )
      }

      return result.data
    },
    onSuccess: () => {
      toast.success('Notification sent successfully')
      setTitle('')
      setBody('')
      setSelectedUserId('')
    },
    onError: (error) => {
      toast.error('Failed to send notification', {
        description: error instanceof Error ? error.message : 'Unknown error',
      })
    },
  })

  const sendAnnouncementMutation = useMutation({
    mutationFn: async () => {
      if (!title || !body) {
        throw new Error('Title and body are required')
      }

      const result = await amplifyClient.mutations.sendAnnouncement({
        title,
        body,
        country: mode === 'country' ? selectedCountry || undefined : undefined,
      })

      if (result.errors || !result.data?.success) {
        throw new Error(
          result.data?.error ||
            result.errors?.[0]?.message ||
            'Failed to send announcement',
        )
      }

      return result.data
    },
    onSuccess: (data) => {
      toast.success(
        `Announcement sent to ${data.sentCount} user${data.sentCount !== 1 ? 's' : ''}`,
      )
      setTitle('')
      setBody('')
      setSelectedCountry('')
    },
    onError: (error) => {
      toast.error('Failed to send announcement', {
        description: error instanceof Error ? error.message : 'Unknown error',
      })
    },
  })

  const handleSend = () => {
    if (mode === 'user') {
      sendToUserMutation.mutate()
    } else {
      sendAnnouncementMutation.mutate()
    }
  }

  const isPending =
    sendToUserMutation.isPending || sendAnnouncementMutation.isPending
  const canSend = title && body && (mode !== 'user' || selectedUserId)

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-6">
        <h2 className="text-2xl font-bold">Send Notifications</h2>
        <p className="text-gray-500 text-sm">
          Broadcast notifications to users or send to a specific user
        </p>
      </div>

      <div className="bg-white rounded-lg shadow border p-6 space-y-6">
        <div className="space-y-1">
          <label className="text-xs font-bold uppercase text-gray-400">
            Send To
          </label>
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => setMode('all')}
              className={`p-3 rounded-md border transition-all text-sm font-medium ${
                mode === 'all'
                  ? 'border-accent bg-accent/10 text-grey'
                  : 'border-border text-grey hover:bg-gray-50'
              }`}
            >
              All Users
            </button>
            <button
              onClick={() => setMode('country')}
              className={`p-3 rounded-md border transition-all text-sm font-medium ${
                mode === 'country'
                  ? 'border-accent bg-accent/10 text-grey'
                  : 'border-border text-grey hover:bg-gray-50'
              }`}
            >
              By Country
            </button>
            <button
              onClick={() => setMode('user')}
              className={`p-3 rounded-md border transition-all text-sm font-medium ${
                mode === 'user'
                  ? 'border-accent bg-accent/10 text-grey'
                  : 'border-border text-grey hover:bg-gray-50'
              }`}
            >
              Single User
            </button>
          </div>
        </div>

        {mode === 'user' && (
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-gray-400">
              User ID
            </label>
            <Input
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              placeholder="Enter user ID"
            />
          </div>
        )}

        {mode === 'country' && (
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-gray-400">
              Select Country
            </label>
            <Select value={selectedCountry} onValueChange={setSelectedCountry}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a country" />
              </SelectTrigger>
              <SelectContent>
                {COUNTRIES.map((country) => (
                  <SelectItem key={country} value={country}>
                    {country.toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-1">
          <label className="text-xs font-bold uppercase text-gray-400">
            Title
          </label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Notification title"
            maxLength={50}
          />
          <p className="text-xs text-gray-400">{title.length}/50 characters</p>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold uppercase text-gray-400">
            Message
          </label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Notification message"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-y min-h-[80px]"
            rows={4}
            maxLength={200}
          />
          <p className="text-xs text-gray-400">{body.length}/200 characters</p>
        </div>

        <div className="pt-4 border-t">
          <Button
            onClick={handleSend}
            disabled={!canSend || isPending}
            className="w-full"
          >
            <Send className="w-4 h-4 mr-2" />
            {isPending ? 'Sending...' : 'Send Notification'}
          </Button>
        </div>
      </div>
    </div>
  )
}
