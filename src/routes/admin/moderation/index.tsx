import { useEffect, useMemo, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { getUrl } from 'aws-amplify/storage'
import { Check, RefreshCw, X } from 'lucide-react'
import { toast } from 'sonner'
import { useImages } from '@/hooks/useImages'
import { Dialog, DialogContent } from '@/components/atoms/Dialog'

import { Button } from '@/components/atoms/Button'
import { amplifyClient } from '@/utils/amplifyClient'

export const Route = createFileRoute('/admin/moderation/')({
  component: ModerationPage,
})

type ModerationStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'PENDING_REVIEW'
  | 'AUTO_REJECTED'
  | 'ADMIN_APPROVED'
  | 'ADMIN_REJECTED'

type ResourceType =
  | 'Story'
  | 'UserProfile'
  | 'Group'
  | 'ChallengeGroupMessage'
  | 'ChallengeGroupEvent'

type ModerationItem = {
  id: string
  resourceType: ResourceType
  title: string
  subtitle?: string
  imageInfo?: string
  imagePath?: string | null
  status: ModerationStatus
  rawStatus?: string | null
  reason?: string | null
  labels?: unknown
  createdAt?: string | null
  raw: any
}

const TABS: Array<{ key: ModerationStatus | 'ALL'; label: string }> = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'PENDING_REVIEW', label: 'Pending review' },
  { key: 'AUTO_REJECTED', label: 'Auto rejected' },
  { key: 'APPROVED', label: 'Auto approved' },
  { key: 'ADMIN_APPROVED', label: 'Admin approved' },
  { key: 'ADMIN_REJECTED', label: 'Admin rejected' },
  { key: 'ALL', label: 'All' },
]

function normalizeStatus(status?: string | null): ModerationStatus {
  return (status || 'PENDING') as ModerationStatus
}

function extractImagePathsFromTiptap(value: unknown): string[] {
  if (!value) return []

  let parsed: any = value

  try {
    if (typeof value === 'string') {
      parsed = JSON.parse(value)
    }
  } catch {
    return []
  }

  const paths: string[] = []

  function walk(node: any) {
    if (!node || typeof node !== 'object') return

    const attrs = node.attrs || {}

    const candidates = [
      attrs.src,
      attrs.title,
      attrs['data-path'],
      attrs.path,
    ].filter(Boolean)

    for (const candidate of candidates) {
      if (typeof candidate === 'string' && candidate.startsWith('content/')) {
        paths.push(candidate)
      }
    }

    if (Array.isArray(node.content)) {
      node.content.forEach(walk)
    }
  }

  walk(parsed)

  return [...new Set(paths)]
}

function labelsToText(labels: unknown) {
  if (!labels) return null

  try {
    if (typeof labels === 'string') return labels

    if (Array.isArray(labels)) {
      return labels
        .map((label: any) =>
          label?.Name
            ? `${label.Name}${label.Confidence ? ` (${Math.round(label.Confidence)}%)` : ''
            }`
            : JSON.stringify(label),
        )
        .join(', ')
    }

    return JSON.stringify(labels)
  } catch {
    return null
  }
}

function ModerationImagePreview({
  item,
  onOpenFullSize,
}: {
  item: ModerationItem
  onOpenFullSize: (url: string) => void
}) {
  const isUserProfile = item.resourceType === 'UserProfile'
  const isGroup = item.resourceType === 'Group'
  const isStory = item.resourceType === 'Story'

  const fileName =
    isUserProfile
      ? item.raw.profilePictureName
      : isGroup
        ? item.raw.iconFileName
        : isStory
          ? item.raw.imageNames?.[0]
          : ''

  const resourceType = isUserProfile ? 'userdata' : 'group'

  const resourceId = item.raw.id

  const { data: images, isLoading } = useImages({
    params: {
      resourceType,
      resourceId,
      fileName: fileName || '',
    },
    enabled: !!fileName && !!resourceType && !!resourceId,
  })

  const imageUrl = images?.[0]?.signedUrl

  if (item.resourceType === 'Story') {
    return (
      <div className="grid grid-cols-2 gap-2 w-full md:w-64 shrink-0">
        {(item.raw.imageNames || [])
          .filter(Boolean)
          .map((imageName: string) => (
            <StoryModerationPreview
              key={imageName}
              storyId={item.raw.id}
              imageName={imageName}
              onOpenFullSize={onOpenFullSize}
            />
          ))}
      </div>
    )
  }
  if (item.resourceType === 'ChallengeGroupMessage') {
    return (
      <DirectStoragePreview
        path={item.raw.imagePath}
        onOpenFullSize={onOpenFullSize}
      />
    )
  }

  if (item.resourceType === 'ChallengeGroupEvent') {
    return (
      <DirectStoragePreview
        path={item.imagePath}
        onOpenFullSize={onOpenFullSize}
      />
    )
  }

  return (
    <div className="w-full md:w-48 h-40 rounded-xl bg-gray-100 overflow-hidden flex items-center justify-center shrink-0">
      {isLoading ? (
        <span className="text-xs text-gray-500">Loading...</span>
      ) : imageUrl ? (
        <img
          src={imageUrl}
          alt="Moderation preview"
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="text-xs text-gray-500 text-center px-2">
          <div>No preview</div>
          {fileName && <div className="mt-1 break-all">{fileName}</div>}
        </div>
      )}
    </div>
  )
}

function DirectStoragePreview({
  path,
  onOpenFullSize,
}: {
  path?: string | null
  onOpenFullSize: (url: string) => void
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadUrl() {
      if (!path) {
        setUrl(null)
        return
      }

      setLoading(true)

      try {
        const { getUrl } = await import('aws-amplify/storage')

        const result = await getUrl({
          path,
          options: { expiresIn: 3600 },
        })

        if (!cancelled) {
          setUrl(result.url.toString())
        }
      } catch (error) {
        console.error('Failed to load direct storage image:', path, error)
        if (!cancelled) setUrl(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadUrl()

    return () => {
      cancelled = true
    }
  }, [path])

  return (
    <div className="w-full md:w-48 h-40 rounded-xl bg-gray-100 overflow-hidden flex items-center justify-center shrink-0">
      {loading ? (
        <span className="text-xs text-gray-500">Loading...</span>
      ) : url ? (
        <img
          src={url}
          alt="Moderation preview"
          onClick={() => onOpenFullSize(url)}
          className="w-full h-full object-cover cursor-zoom-in"
        />
      ) : (
        <div className="text-xs text-gray-500 text-center px-2">
          <div>No preview</div>
          {path && <div className="mt-1 break-all">{path}</div>}
        </div>
      )}
    </div>
  )
}

function StoryModerationPreview({
  storyId,
  imageName,
  onOpenFullSize,
}: {
  storyId: string
  imageName: string
  onOpenFullSize: (url: string) => void
}) {
  const { data: images, isLoading } = useImages({
    params: {
      resourceType: 'story',
      resourceId: storyId,
      fileName: imageName,
    },
    enabled: !!storyId && !!imageName,
  })

  const imageUrl = images?.[0]?.signedUrl


  return (
    <div className="aspect-square rounded-xl bg-gray-100 overflow-hidden flex items-center justify-center">
      {isLoading ? (
        <span className="text-xs text-gray-500">Loading...</span>
      ) : imageUrl ? (
        <img
          src={imageUrl}
          alt="Story moderation preview"
          onClick={() => onOpenFullSize(imageUrl)}
          className="w-full h-full object-cover cursor-zoom-in"
        />
      ) : (
        <span className="text-xs text-gray-500">No preview</span>
      )}
    </div>
  )
}

function ModerationPage() {
  const [activeTab, setActiveTab] = useState<ModerationStatus | 'ALL'>(
    'PENDING',
  )
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null)

  const {
    data: items = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['admin-image-moderation'],
    queryFn: async () => {
      const [storiesRes, profilesRes, groupsRes, messagesRes, eventsRes] =
        await Promise.all([
          amplifyClient.models.Story.list({ limit: 10000000 }),
          amplifyClient.models.UserProfile.list({ limit: 10000000 }),
          amplifyClient.models.Group.list({ limit: 10000000 }),
          amplifyClient.models.ChallengeGroupMessage.list({ limit: 10000000 }),
          amplifyClient.models.ChallengeGroupEvent.list({ limit: 10000000 }),
        ])

      const moderationItems: ModerationItem[] = []

      for (const story of storiesRes.data || []) {
        if (!story.imageNames?.length && !story.imageModerationStatus) continue

        moderationItems.push({
          id: `Story:${story.id}`,
          resourceType: 'Story',
          title: story.title || 'Story',
          subtitle: story.owner ? `Owner: ${story.owner}` : undefined,
          imageInfo: story.imageNames?.join(', ') || 'No image names',
          status: normalizeStatus(story.imageModerationStatus),
          rawStatus: story.imageModerationStatus,
          reason: story.imageModerationReason,
          labels: story.imageModerationLabels,
          createdAt: story.createdAt,
          raw: story,
        })
      }

      for (const profile of profilesRes.data || []) {
        if (!profile.profilePictureName && !profile.profileImageModerationStatus)
          continue

        moderationItems.push({
          id: `UserProfile:${profile.id}`,
          resourceType: 'UserProfile',
          title: profile.name || 'User profile',
          subtitle: profile.country ? `Country: ${profile.country}` : undefined,
          imageInfo: profile.profilePictureName || 'No profile picture name',
          status: normalizeStatus(profile.profileImageModerationStatus),
          rawStatus: profile.profileImageModerationStatus,
          reason: profile.profileImageModerationReason,
          labels: profile.profileImageModerationLabels,
          createdAt: profile.lastActivityAt,
          raw: profile,
        })
      }

      for (const group of groupsRes.data || []) {
        if (!group.iconFileName && !group.iconModerationStatus) continue

        moderationItems.push({
          id: `Group:${group.id}`,
          resourceType: 'Group',
          title: group.name || 'Group',
          subtitle: group.country ? `Country: ${group.country}` : undefined,
          imageInfo: group.iconFileName || 'No group icon',
          status: normalizeStatus(group.iconModerationStatus),
          rawStatus: group.iconModerationStatus,
          reason: group.iconModerationReason,
          labels: group.iconModerationLabels,
          createdAt: group.createdAt,
          raw: group,
        })
      }

      for (const message of messagesRes.data || []) {
        if (!message.imagePath && !message.imageModerationStatus) continue

        moderationItems.push({
          id: `ChallengeGroupMessage:${message.id}`,
          resourceType: 'ChallengeGroupMessage',
          title: 'Challenge group message',
          subtitle: `Challenge: ${message.challengeId}`,
          imageInfo: message.imagePath || 'No image path',
          status: normalizeStatus(message.imageModerationStatus),
          rawStatus: message.imageModerationStatus,
          reason: message.imageModerationReason,
          labels: message.imageModerationLabels,
          createdAt: message.createdAt,
          raw: message,
        })
      }

      for (const event of eventsRes.data || []) {
        const imagePaths = extractImagePathsFromTiptap(event.description)

        if (imagePaths.length === 0 && !event.imageModerationStatus) continue

        for (const imagePath of imagePaths.length > 0 ? imagePaths : [null]) {
          moderationItems.push({
            id: `ChallengeGroupEvent:${event.id}:${imagePath || 'no-image'}`,
            resourceType: 'ChallengeGroupEvent',
            title: event.title || 'Challenge group event',
            subtitle: `Challenge: ${event.challengeId}`,
            imageInfo: imagePath || 'Images inside event description',
            imagePath,
            status: normalizeStatus(event.imageModerationStatus),
            rawStatus: event.imageModerationStatus,
            reason: event.imageModerationReason,
            labels: event.imageModerationLabels,
            createdAt: event.createdAt,
            raw: event,
          })
        }
      }

      return moderationItems.sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
      )
    },
  })

  const filteredItems = useMemo(() => {
    if (activeTab === 'ALL') return items
    return items.filter((item) => item.status === activeTab)
  }, [items, activeTab])

  const counts = useMemo(() => {
    return {
      PENDING: items.filter((i) => i.status === 'PENDING').length,
      PENDING_REVIEW: items.filter((i) => i.status === 'PENDING_REVIEW').length,
      AUTO_REJECTED: items.filter((i) => i.status === 'AUTO_REJECTED').length,
      APPROVED: items.filter((i) => i.status === 'APPROVED').length,
      ADMIN_APPROVED: items.filter((i) => i.status === 'ADMIN_APPROVED').length,
      ADMIN_REJECTED: items.filter((i) => i.status === 'ADMIN_REJECTED').length,
    }
  }, [items])

  const updateStatus = async (
    item: ModerationItem,
    nextStatus: ModerationStatus,
  ) => {
    setUpdatingId(item.id)

    try {
      const moderatedAt = new Date().toISOString()




      if (item.resourceType === 'Story') {
        await amplifyClient.models.Story.update({
          id: item.raw.id,
          imageModerationStatus: nextStatus,
          imageModeratedAt: moderatedAt,
        })
      }


      if (item.resourceType === 'UserProfile') {
        await amplifyClient.models.UserProfile.update({
          id: item.raw.id,
          profileImageModerationStatus: nextStatus,
          profileImageModeratedAt: moderatedAt,
        })
      }

      if (item.resourceType === 'Group') {
        await amplifyClient.models.Group.update({
          id: item.raw.id,
          iconModerationStatus: nextStatus,
          iconModeratedAt: moderatedAt,
        })
      }

      if (item.resourceType === 'ChallengeGroupMessage') {
        await amplifyClient.models.ChallengeGroupMessage.update({
          id: item.raw.id,
          imageModerationStatus: nextStatus,
          imageModeratedAt: moderatedAt,
        })
      }

      if (item.resourceType === 'ChallengeGroupEvent') {
        await amplifyClient.models.ChallengeGroupEvent.update({
          id: item.raw.id,
          imageModerationStatus: nextStatus,
          imageModeratedAt: moderatedAt,
        })
      }

      toast.success(`Status changed to ${nextStatus}`)
      await refetch()
    } catch (error) {
      console.error(error)
      toast.error('Failed to update moderation status')
    } finally {
      setUpdatingId(null)
    }
  }

  const deleteModerationItem = async (item: ModerationItem) => {
    if (item.resourceType !== 'Story') {
      toast.error('Only stories can be deleted from moderation for now')
      return
    }

    if (!window.confirm('Delete this story? This cannot be undone.')) return

    setUpdatingId(item.id)

    try {
      await amplifyClient.models.Story.delete({
        id: item.raw.id,
      })

      toast.success('Story deleted')
      await refetch()
    } catch (error) {
      console.error(error)
      toast.error('Failed to delete story')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Image Moderation</h1>
          <p className="text-gray-500 mt-1">
            Review uploaded images. Empty status is treated as Pending.
          </p>
        </div>

        <Button
          variant="secondary"
          className="w-fit"
          onClick={() => refetch()}
          disabled={isLoading}
        >
          <RefreshCw className="size-4" />
          Refresh
        </Button>
      </div>

      <div className="flex gap-2 overflow-auto">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-xl whitespace-nowrap border transition ${activeTab === tab.key
              ? 'bg-black text-white'
              : 'bg-white hover:bg-gray-50'
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
        <StatCard label="Pending" value={counts.PENDING} />
        <StatCard label="Pending review" value={counts.PENDING_REVIEW} />
        <StatCard label="Auto rejected" value={counts.AUTO_REJECTED} />
        <StatCard label="Auto approved" value={counts.APPROVED} />
        <StatCard label="Admin approved" value={counts.ADMIN_APPROVED} />
        <StatCard label="Admin rejected" value={counts.ADMIN_REJECTED} />
      </div>

      <div className="bg-white rounded-2xl shadow-sm p-6">
        {isLoading ? (
          <div className="py-24 text-center text-gray-500">Loading...</div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24">
            <p className="font-semibold">No moderation items found</p>
            <p className="text-gray-500 mt-2">Current filter: {activeTab}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredItems.map((item) => {
              const labelsText = labelsToText(item.labels)

              return (
                <div
                  key={item.id}
                  className="border rounded-2xl p-4 flex flex-col md:flex-row gap-4 justify-between"
                >
                  <ModerationImagePreview
                    item={item}
                    onOpenFullSize={setPreviewImageUrl}
                  />

                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold px-2 py-1 rounded-full bg-gray-100">
                        {item.resourceType}
                      </span>

                      <span className="text-xs font-semibold px-2 py-1 rounded-full bg-blue-50 text-blue-700">
                        {item.status}
                      </span>

                      {!item.rawStatus && (
                        <span className="text-xs font-semibold px-2 py-1 rounded-full bg-yellow-50 text-yellow-700">
                          No stored status
                        </span>
                      )}
                    </div>

                    <h2 className="font-bold text-lg">{item.title}</h2>

                    {item.subtitle && (
                      <p className="text-sm text-gray-500">{item.subtitle}</p>
                    )}

                    {item.imageInfo && (
                      <p className="text-sm text-gray-700 break-all">
                        <span className="font-semibold">Image:</span>{' '}
                        {item.imageInfo}
                      </p>
                    )}

                    {item.reason && (
                      <p className="text-sm text-red-600">
                        <span className="font-semibold">Reason:</span>{' '}
                        {item.reason}
                      </p>
                    )}

                    {labelsText && (
                      <p className="text-xs text-gray-500 break-all">
                        <span className="font-semibold">Labels:</span>{' '}
                        {labelsText}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 md:w-48 shrink-0">
                    <Button
                      onClick={() => updateStatus(item, 'ADMIN_APPROVED')}
                      disabled={updatingId === item.id}
                      className="w-full"
                    >
                      <Check className="size-4" />
                      Approve
                    </Button>

                    {item.resourceType === 'Story' &&
                      (item.status === 'AUTO_REJECTED' ||
                        item.status === 'ADMIN_REJECTED') ? (
                      <Button
                        variant="outline"
                        onClick={() => deleteModerationItem(item)}
                        disabled={updatingId === item.id}
                        className="w-full text-red-700 border-red-300 hover:bg-red-50"
                      >
                        <X className="size-4" />
                        Delete story
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        onClick={() => updateStatus(item, 'ADMIN_REJECTED')}
                        disabled={updatingId === item.id}
                        className="w-full text-red-500 border-red-200 hover:bg-red-50"
                      >
                        <X className="size-4" />
                        Reject
                      </Button>
                    )}

                    <Button
                      variant="secondary"
                      onClick={() => updateStatus(item, 'PENDING_REVIEW')}
                      disabled={updatingId === item.id}
                      className="w-full"
                    >
                      Send to review
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <Dialog
        open={!!previewImageUrl}
        onOpenChange={() => setPreviewImageUrl(null)}
      >
        <DialogContent className="max-w-[90vw] max-h-[90vh] p-2">
          {previewImageUrl && (
            <img
              src={previewImageUrl}
              alt="Full size moderation preview"
              className="max-w-full max-h-[85vh] object-contain mx-auto"
            />
          )}
        </DialogContent>
      </Dialog>

    </div>
  )
}



function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  )
}