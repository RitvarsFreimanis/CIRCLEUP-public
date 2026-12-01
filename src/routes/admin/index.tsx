import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Copy, Eye, EyeOff, Plus, Trash2, X } from 'lucide-react'

import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/Select.tsx'

const countryMap: Record<string, string> = {
  gb: 'United Kingdom',
  no: 'Norway',
  de: 'Germany',
  lv: 'Latvia',
}

export const Route = createFileRoute('/admin/')({
  component: AdminDashboard,
})

function AdminDashboard() {
  const navigate = useNavigate()
  const [selectedCountry, setSelectedCountry] = useState<string>('All')
  const [isCreating, setIsCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newAdminTitle, setNewAdminTitle] = useState('')
  const [newCountry, setNewCountry] = useState('gb')
  const [newCategory, setNewCategory] = useState('Food')
  const [creating, setCreating] = useState(false)
  const [duplicateTarget, setDuplicateTarget] = useState<string | null>(null)
  const [duplicateCategory, setDuplicateCategory] = useState('Food')
  const [duplicating, setDuplicating] = useState(false)

  const {
    data: challenges,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['admin-challenges', selectedCountry],
    queryFn: async () => {
      const filter =
        selectedCountry !== 'All'
          ? { country: { eq: selectedCountry } }
          : undefined

      const { data } = await amplifyClient.models.Challenge.list({
        filter,
        limit: 10000000,
      })
      console.log('Challenge list result:', data)

      return data
    },
  })

  const handlePreviewChallenge = (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    e.stopPropagation()

    navigate({
      to: '/admin/preview/$id',
      params: { id },
    })
  }

  const handleCreateChallenge = async () => {
    if (!newTitle) return
    setCreating(true)

    try {
      const challengeId = window.crypto.randomUUID()

      const { data: node, errors: nodeErrors } =
        await amplifyClient.models.ChallengeNode.create({
          challengeId,
          type: 'article',
          contentCode: 'start-' + challengeId.slice(0, 8),
          transitions: JSON.stringify([]),
        })

      if (nodeErrors || !node) {
        throw new Error(
          nodeErrors?.[0]?.message || 'Failed to create initial node',
        )
      }

      const { errors: challengeErrors } =
        await amplifyClient.models.Challenge.create({
          id: challengeId,
          title: newTitle,
          adminTitle: newAdminTitle || null,
          country: newCountry,
          category: (['Food', 'Electronics', 'Textile', 'Packaging'].includes(
            newCategory,
          )
            ? newCategory
            : 'Food') as any,
          startNodeId: node.id,
          startTime: new Date().toISOString(),
          endTime: new Date(
            Date.now() + 30 * 24 * 60 * 60 * 1000,
          ).toISOString(),
          isVisible: false,
        })

      if (challengeErrors) {
        throw new Error(challengeErrors[0].message)
      }

      await refetch()
      setIsCreating(false)
      setNewTitle('')
      setNewAdminTitle('')
      setNewCountry('gb')
      setNewCategory('Food')

      navigate({
        to: '/admin/challenges/$challengeId',
        params: { challengeId },
      })
    } catch (e) {
      console.error(e)
      alert(e instanceof Error ? e.message : 'Failed to create challenge')
    } finally {
      setCreating(false)
    }
  }

  const handleToggleVisibility = async (
    e: React.MouseEvent,
    id: string,
    currentVisibility: boolean,
    country?: string | null,
  ) => {
    e.preventDefault()
    e.stopPropagation()

    try {
      await amplifyClient.models.Challenge.update({
        id,
        isVisible: !currentVisibility,
      })

      if (!currentVisibility) {
        try {
          await amplifyClient.mutations.sendAnnouncement({
            title: 'New challenge available!',
            body: 'A new challenge just dropped \u2014 ready to start?',
            country: country || undefined,
          })
        } catch {
          // Silent fail - notification is non-critical
        }
      }

      await refetch()
    } catch (error) {
      console.error(error)
      alert('Failed to update challenge visibility')
    }
  }

  const handleDeleteChallenge = async (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    e.stopPropagation()

    if (
      !confirm(
        'Are you sure you want to delete this challenge? This will not delete the associated content but will remove the challenge and its nodes.',
      )
    )
      return

    try {
      const nodes = (await listAll(
        amplifyClient.models.ChallengeNode.list,
        {
          filter: { challengeId: { eq: id } },
        },
      )) as any[]

      for (const node of nodes) {
        await amplifyClient.models.ChallengeNode.delete({ id: node.id })
      }

      await amplifyClient.models.Challenge.delete({ id })
      await refetch()
    } catch (error) {
      console.error(error)
      alert('Failed to delete challenge')
    }
  }

  const handleDuplicateChallenge = (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    e.stopPropagation()
    setDuplicateTarget(id)
    setDuplicateCategory('Food')
  }

  const confirmDuplicate = async () => {
    if (!duplicateTarget) return
    const id = duplicateTarget
    setDuplicating(true)

    try {
      const { data: originalChallenge } =
        await amplifyClient.models.Challenge.get({ id })

      if (!originalChallenge) {
        throw new Error('Challenge not found')
      }

      if (!originalChallenge.startNodeId) {
        throw new Error('Challenge has no start node')
      }

      const allNodes = (await listAll(
        amplifyClient.models.ChallengeNode.list,
        {
          filter: { challengeId: { eq: id } },
        }
      )) as any[]

      if (allNodes.length === 0) {
        throw new Error('No nodes found for this challenge')
      }

      const newChallengeId = window.crypto.randomUUID()
      const nodeIdMap = new Map<string, string>()

      for (const node of allNodes) {
        nodeIdMap.set(node.id, window.crypto.randomUUID())
      }

      if (!nodeIdMap.has(originalChallenge.startNodeId)) {
        throw new Error(
          `Start node ${originalChallenge.startNodeId} not found in challenge nodes. Found ${allNodes.length} nodes.`,
        )
      }

      const newNodes: any[] = []

      for (const originalNode of allNodes) {
        const newNodeId = nodeIdMap.get(originalNode.id)!

        let transitions = []
        try {
          const originalTransitions = JSON.parse(
            originalNode.transitions as string,
          )
          transitions = originalTransitions.map((t: any) => ({
            ...t,
            targetNodeId: nodeIdMap.get(t.targetNodeId) || t.targetNodeId,
          }))
        } catch {
          transitions = []
        }

        const { data: newNode, errors: nodeErrors } =
          await amplifyClient.models.ChallengeNode.create({
            id: newNodeId,
            challengeId: newChallengeId,
            type: originalNode.type,
            contentCode: originalNode.contentCode,
            transitions: JSON.stringify(transitions),
            guidance: originalNode.guidance,
            guidancePosition: originalNode.guidancePosition,
            dashboardConfig: originalNode.dashboardConfig,
            previousNodeId: originalNode.previousNodeId
              ? nodeIdMap.get(originalNode.previousNodeId)
              : undefined,
          })

        if (nodeErrors || !newNode) {
          throw new Error(
            nodeErrors?.[0]?.message || 'Failed to create node copy',
          )
        }

        newNodes.push(newNode)
      }

      const newStartNodeId = nodeIdMap.get(originalChallenge.startNodeId)!

      if (!newStartNodeId) {
        throw new Error('Failed to map start node ID')
      }

      const { errors: challengeErrors } =
        await amplifyClient.models.Challenge.create({
          id: newChallengeId,
          title: `Copy of ${originalChallenge.title}`,
          adminTitle: originalChallenge.adminTitle
            ? `Copy of ${originalChallenge.adminTitle}`
            : `Copy of ${originalChallenge.title}`,
          country: originalChallenge.country,
          category: duplicateCategory as
            | 'Food'
            | 'Electronics'
            | 'Textile'
            | 'Packaging',
          startNodeId: newStartNodeId,
          startTime: originalChallenge.startTime,
          endTime: originalChallenge.endTime,
          isVisible: false,
        })

      if (challengeErrors) {
        throw new Error(challengeErrors[0].message)
      }

      await refetch()
      setDuplicateTarget(null)
      alert('Challenge duplicated successfully!')
    } catch (error) {
      console.error(error)
      alert(
        error instanceof Error
          ? error.message
          : 'Failed to duplicate challenge',
      )
    } finally {
      setDuplicating(false)
    }
  }

  if (isLoading) return <div className="p-8">Loading...</div>

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-10 gap-4">
        <div>
          <h2 className="text-3xl font-black tracking-tight">Challenges</h2>
          <p className="text-gray-500">
            Manage and create interactive challenges.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-48">
            <Select value={selectedCountry} onValueChange={setSelectedCountry}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by country" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Countries</SelectItem>
                <SelectItem value="gb">United Kingdom</SelectItem>
                <SelectItem value="no">Norway</SelectItem>
                <SelectItem value="de">Germany</SelectItem>
                <SelectItem value="lv">Latvia</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button onClick={() => setIsCreating(true)} className="w-auto px-6">
            <Plus className="w-5 h-5 mr-2" /> Create Challenge
          </Button>
        </div>
      </div>

      {isCreating && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-lg">New Challenge</h3>
              <button
                onClick={() => setIsCreating(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-gray-400 tracking-wider">
                  Title
                </label>
                <Input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Sustainable Food Journey"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-gray-400 tracking-wider">
                  Admin Title
                </label>
                <Input
                  value={newAdminTitle}
                  onChange={(e) => setNewAdminTitle(e.target.value)}
                  placeholder="Optional internal/admin title"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-gray-400 tracking-wider">
                    Country (ISO)
                  </label>
                  <Select value={newCountry} onValueChange={setNewCountry}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="gb">United Kingdom</SelectItem>
                      <SelectItem value="no">Norway</SelectItem>
                      <SelectItem value="de">Germany</SelectItem>
                      <SelectItem value="lv">Latvia</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-gray-400 tracking-wider">
                    Category
                  </label>
                  <Select value={newCategory} onValueChange={setNewCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                      {['Food', 'Electronics', 'Textile', 'Packaging'].map(
                        (cat) => (
                          <SelectItem key={cat} value={cat}>
                            {cat}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="p-6 bg-gray-50 flex gap-3">
              <Button
                onClick={handleCreateChallenge}
                disabled={creating || !newTitle}
                className="flex-1"
              >
                {creating ? 'Creating...' : 'Create Challenge'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setIsCreating(false)}
                className="px-6 w-auto"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {duplicateTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-lg">Duplicate Challenge</h3>
              <button
                onClick={() => setDuplicateTarget(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-gray-400 tracking-wider">
                  Category
                </label>
                <Select
                  value={duplicateCategory}
                  onValueChange={setDuplicateCategory}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    {['Food', 'Electronics', 'Textile', 'Packaging'].map(
                      (cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="p-6 bg-gray-50 flex gap-3">
              <Button
                onClick={confirmDuplicate}
                disabled={duplicating}
                className="flex-1"
              >
                {duplicating ? 'Duplicating...' : 'Duplicate Challenge'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setDuplicateTarget(null)}
                className="px-6 w-auto"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {challenges?.map((challenge) => (
          <Link
            key={challenge.id}
            to={'/admin/challenges/$challengeId'}
            params={{ challengeId: challenge.id }}
            className="group relative"
          >
            <div className="bg-white p-6 rounded-xl shadow-sm border hover:border-blue-300 hover:shadow-md transition-all h-full flex flex-col">
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-widest bg-blue-50 text-blue-600 px-2 py-1 rounded">
                    {challenge.category}
                  </span>
                  {challenge.isVisible ? (
                    <span className="text-[10px] font-black uppercase tracking-widest bg-green-50 text-green-600 px-2 py-1 rounded flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      Visible
                    </span>
                  ) : (
                    <span className="text-[10px] font-black uppercase tracking-widest bg-gray-100 text-gray-600 px-2 py-1 rounded flex items-center gap-1">
                      <EyeOff className="w-3 h-3" />
                      Hidden
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="tertriary"
                    onClick={(e) =>
                      handleToggleVisibility(
                        e,
                        challenge.id,
                        challenge.isVisible ?? true,
                        challenge.country,
                      )
                    }
                    className="h-8 w-8 p-0 text-gray-300 hover:text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity"
                    title={
                      challenge.isVisible ? 'Hide from users' : 'Show to users'
                    }
                  >
                    {challenge.isVisible ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </Button>

                  <Button
                    variant="tertriary"
                    onClick={(e) => handleDuplicateChallenge(e, challenge.id)}
                    className="h-8 w-8 p-0 text-gray-300 hover:text-green-500 opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Duplicate Challenge"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>

                  <Button
                    variant="tertriary"
                    onClick={(e) => handleDeleteChallenge(e, challenge.id)}
                    className="h-8 w-8 p-0 text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Delete Challenge"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>

                  <Button
                    variant="tertriary"
                    onClick={(e) => handlePreviewChallenge(e, challenge.id)}
                    className="h-8 w-8 p-0 text-gray-300 hover:text-purple-500 opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Preview Challenge"
                  >
                    <Eye className="w-4 h-4" />
                  </Button>

                  <span className="text-xs font-bold text-gray-400 uppercase">
                    {challenge.country
                      ? countryMap[challenge.country] || challenge.country
                      : 'N/A'}
                  </span>
                </div>
              </div>

              <div className="mb-4">
                <h3 className="text-xl font-bold group-hover:text-blue-600 transition-colors">
                  {challenge.adminTitle || challenge.title}
                </h3>

                {challenge.adminTitle && (
                  <p className="text-sm text-gray-500 mt-1">
                    Public title: {challenge.title}
                  </p>
                )}
              </div>

              <div className="mt-auto pt-4 border-t border-gray-50 flex justify-between items-center text-xs text-gray-400">
                <p>
                  Created:{' '}
                  {new Date(challenge.createdAt || '').toLocaleDateString(
                    'en-GB',
                  )}
                </p>
                <span className="font-bold text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity">
                  Edit &rarr;
                </span>
              </div>
            </div>
          </Link>
        ))}

        {challenges?.length === 0 && (
          <div className="col-span-full text-center py-20 bg-gray-50 rounded-xl border-2 border-dashed">
            <p className="text-gray-400 mb-4 font-medium">
              No challenges found.
            </p>
            <Button
              onClick={() => setIsCreating(true)}
              variant="secondary"
              className="w-auto"
            >
              Create your first challenge
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}