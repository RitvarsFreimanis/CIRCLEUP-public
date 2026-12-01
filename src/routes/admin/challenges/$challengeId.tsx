import { useQuery } from '@tanstack/react-query'
import {
  createFileRoute,
  useNavigate as useRouterNavigate,
} from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { Trash2 } from 'lucide-react'
import type { ContentNarrativeStage } from '@/types/content'
import type { NodeTransitions } from '@/types/challenge'
import { listAll } from '@/utils/amplifyUtils'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/atoms/Dialog'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { ChallengeGraph } from '@/components/organisms/admin/ChallengeGraph'
import { NodeEditorPanel } from '@/components/organisms/admin/NodeEditorPanel'
import { NarrativeStagesEditor } from '@/components/organisms/admin/NarrativeStagesEditor'
import { useUpdateChallenge } from '@/hooks/useChallenges'
import { useAllHabits } from '@/hooks/useHabits'
import { amplifyClient } from '@/utils/amplifyClient'
import { Combobox } from '@/components/atoms/Combobox'
import {
  createNewTransition,
  updateMultipleParentTransitions,
  updateTargetNodeBacklinks,
  validateAndProcessTransitions,
} from '@/utils/transitionHelpers'
import { safeJsonParse } from '@/utils/utils'

export const Route = createFileRoute('/admin/challenges/$challengeId')({
  component: ChallengeEditor,
})

function isoToDatetimeLocal(iso: string): string {
  const date = new Date(iso)
  const tzOffsetMs = date.getTimezoneOffset() * 60_000

  return new Date(date.getTime() - tzOffsetMs).toISOString().slice(0, 16)
}

function ChallengeEditor() {
  const navigate = useRouterNavigate()
  const { challengeId } = Route.useParams()
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editAdminTitle, setEditAdminTitle] = useState('')
  const [editCountry, setEditCountry] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [editHabitId, setEditHabitId] = useState('')
  const [editHabitRequiredCompletions, setEditHabitRequiredCompletions] =
    useState(0)
  const [showNarrativeEditor, setShowNarrativeEditor] = useState(false)
  const [challengeHabits, setChallengeHabits] = useState<
    Array<{
      habitId: string
      habitTitle?: string
      habitCountry?: string
      requiredCompletions: number
    }>
  >([])
  const [showAddHabitDialog, setShowAddHabitDialog] = useState(false)
  const [newHabitId, setNewHabitId] = useState('')
  const [newHabitCompletions, setNewHabitCompletions] = useState(30)
  const [narrativeStages, setNarrativeStages] = useState<
    Array<ContentNarrativeStage>
  >([])

  const { mutateAsync: updateChallengeAsync, isPending: isSaving } =
    useUpdateChallenge()

  const { data: habits } = useAllHabits()

  const {
    data: challenge,
    isLoading: challengeLoading,
    refetch: refetchChallenge,
  } = useQuery({
    queryKey: ['admin-challenge', challengeId],
    queryFn: async () => {
      const { data, errors } = await amplifyClient.models.Challenge.get({
        id: challengeId,
      })

      if (errors) {
        console.error('Errors fetching challenge:', errors)
        throw new Error(errors.map((e) => e.message).join(', '))
      }

      if (data) {
        setEditTitle(data.title)
        setEditAdminTitle(data.adminTitle || '')
        setEditCountry(data.country || '')
        setStartTime(isoToDatetimeLocal(data.startTime ?? ''))
        setEndTime(isoToDatetimeLocal(data.endTime ?? ''))
        setEditHabitId(data.habitId || '')
        setEditHabitRequiredCompletions(data.habitRequiredCompletions || 0)
      }
      return data
    },
  })

  const { data: challengeHabitsData, refetch: refetchChallengeHabits } =
    useQuery({
      queryKey: ['challenge-habits', challengeId],
      queryFn: async () => {
        const { data, errors } = await amplifyClient.models.ChallengeHabit.list(
          {
            filter: { challengeId: { eq: challengeId } },
            limit: 10000000,
          },
        )
        if (errors) throw new Error(errors[0].message)

        const enriched = await Promise.all(
          (data || []).map(async (ch) => {
            const { data: habit } = await amplifyClient.models.Habit.get({
              id: ch.habitId,
            })
            return {
              habitId: ch.habitId,
              habitTitle: habit?.title || ch.habitId,
              habitCountry: habit?.country,
              requiredCompletions: ch.requiredCompletions,
            }
          }),
        )
        setChallengeHabits(enriched)
        return data
      },
    })

  useEffect(() => {
    if (challenge?.narrativeStages) {
      const stages = safeJsonParse<Array<ContentNarrativeStage>>(
        challenge.narrativeStages,
        [],
      )
      setNarrativeStages(stages ?? [])
    } else {
      console.log('No narrativeStages in challenge data')
    }
  }, [challenge])

  const {
    data: nodes,
    isLoading: nodesLoading,
    refetch: refetchNodes,
  } = useQuery({
    queryKey: ['admin-challenge-nodes', challengeId],
    queryFn: () =>
      listAll(amplifyClient.models.ChallengeNode.list, {
        filter: { challengeId: { eq: challengeId } },
      }),
  })

  const handleAddHabit = async () => {
    if (!newHabitId || newHabitCompletions <= 0) {
      toast.error('Invalid habit configuration')
      return
    }

    const habit = habits?.find((h) => h.id === newHabitId)
    if (!habit) return

    try {
      await amplifyClient.models.ChallengeHabit.create({
        challengeId,
        habitId: newHabitId,
        requiredCompletions: newHabitCompletions,
      })
      await refetchChallengeHabits()
      setShowAddHabitDialog(false)
      setNewHabitId('')
      setNewHabitCompletions(30)
      toast.success('Habit added to challenge')
    } catch (e) {
      console.error(e)
      toast.error('Failed to add habit')
    }
  }

  const handleRemoveHabit = async (habitId: string) => {
    if (!confirm('Remove this habit from the challenge?')) return

    try {
      await amplifyClient.models.ChallengeHabit.delete({
        challengeId,
        habitId,
      })
      await refetchChallengeHabits()
      toast.success('Habit removed')
    } catch (e) {
      console.error(e)
      toast.error('Failed to remove habit')
    }
  }

  const handleSaveSettings = async () => {
    try {
      await updateChallengeAsync({
        id: challengeId,
        title: editTitle,
        adminTitle: editAdminTitle || null,
        country: editCountry,
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
        habitId: editHabitId || null,
        habitRequiredCompletions: editHabitRequiredCompletions || null,
      })
      await refetchChallenge()
      setIsEditing(false)
      toast.success('Settings updated')
    } catch (e) {
      console.error(e)
      toast.error('Failed to update challenge settings')
    }
  }

  const handleConnect = async (sourceId: string, targetId: string) => {
    const sourceNode = (nodes as any[])?.find((n: any) => n.id === sourceId)
    if (!sourceNode || !nodes) return

    let transitions: NodeTransitions = []
    try {
      transitions =
        typeof sourceNode.transitions === 'string'
          ? JSON.parse(sourceNode.transitions)
          : (sourceNode.transitions as any) || []
    } catch (e) { }

    const newTransition = createNewTransition(targetId, sourceNode.type)
    const allTransitions = [...transitions, newTransition]

    const processedTransitions = validateAndProcessTransitions(
      allTransitions,
      nodes,
      sourceNode.type,
    )

    try {
      await amplifyClient.models.ChallengeNode.update({
        id: sourceId,
        transitions: JSON.stringify(processedTransitions),
      })

      await updateTargetNodeBacklinks(sourceId, processedTransitions)

      await refetchNodes()

      const updatedNodes = await listAll(
        amplifyClient.models.ChallengeNode.list,
        { filter: { challengeId: { eq: challengeId } } },
      )
      if (updatedNodes.length > 0) {
        await updateMultipleParentTransitions(updatedNodes)
      }

      await refetchNodes()
    } catch (e) {
      console.error('Failed to update transitions:', e)
      toast.error('Failed to update transitions', {
        description: e instanceof Error ? e.message : JSON.stringify(e),
      })
    }
  }

  const handleCreateNode = async () => {
    try {
      const { data: node, errors } =
        await amplifyClient.models.ChallengeNode.create({
          challengeId,
          type: 'article',
          contentCode: 'new-node-' + Math.random().toString(36).slice(2, 7),
          transitions: JSON.stringify([]),
        })
      if (errors) {
        throw new Error(errors[0].errorType)
      }
      if (node) {
        await refetchNodes()
        setSelectedNodeId(node.id)
      }
    } catch (e) {
      toast.error('Something went wrong creating node', {
        description: String(e),
      })
    }
  }

  const handleDelete = async () => {
    if (
      !confirm(
        'Are you sure you want to delete this challenge and all its nodes?',
      )
    )
      return
    try {
      const nodes = await listAll(amplifyClient.models.ChallengeNode.list, {
        filter: { challengeId: { eq: challengeId } },
      })
      for (const node of nodes) {
        await amplifyClient.models.ChallengeNode.delete({
          id: (node as any).id
        })
      }

      await amplifyClient.models.Challenge.delete({ id: challengeId })
      navigate({ to: '/admin' })
      toast.success('Challenge deleted')
    } catch (e) {
      console.error(e)
      toast.error('Failed to delete challenge')
    }
  }

  const handleSaveNarratives = async () => {
    try {
      const result = await updateChallengeAsync({
        id: challengeId,
        narrativeStages: JSON.stringify(narrativeStages),
      })

      await refetchChallenge()
      setShowNarrativeEditor(false)
      toast.success('Stage narratives saved')
    } catch (e) {
      console.error('Save error:', e)
      toast.error('Failed to save narratives')
    }
  }

  if (challengeLoading || nodesLoading)
    return <div className="p-8">Loading...</div>
  if (!challenge) return <div className="p-8">Challenge not found</div>

  return (
    <div className="flex flex-col h-full">
      <div className="border-b bg-white p-4 flex justify-between items-center shadow-sm z-10">
        <div className="flex items-center gap-4 group">
          <div>
            <h2 className="text-xl font-bold">
              {challenge.adminTitle || challenge.title}
            </h2>
            {challenge.adminTitle && (
              <p className="text-sm text-gray-500">Public title: {challenge.title}</p>
            )}
            <p className="text-xs text-gray-400 flex items-center gap-2">
              <span className="uppercase font-semibold bg-gray-100 px-1.5 py-0.5 rounded">
                {challenge.country || 'Global'}
              </span>
              <span>ID: {challenge.id}</span>
            </p>
          </div>
          <Button
            variant="secondary"
            className="w-fit"
            onClick={() => setIsEditing(true)}
          >
            Edit Settings
          </Button>
        </div>

        <Dialog open={isEditing} onOpenChange={setIsEditing}>
          <DialogContent>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-bold text-gray-400">
                  Title
                </label>
                <Input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="h-9 w-64"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-bold text-gray-400">
                  Admin Title
                </label>
                <Input
                  value={editAdminTitle}
                  onChange={(e) => setEditAdminTitle(e.target.value)}
                  className="h-9 w-64"
                  placeholder="Optional internal/admin title"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-bold text-gray-400">
                  Country (ISO)
                </label>
                <Input
                  value={editCountry}
                  onChange={(e) => setEditCountry(e.target.value)}
                  className="h-9 w-24"
                  placeholder="e.g. gb"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-bold text-gray-400">
                  Start time
                </label>
                <input
                  type="datetime-local"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-bold text-gray-400">
                  End time
                </label>
                <input
                  type="datetime-local"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-bold text-gray-400">
                  Challenge Habits
                </label>
                <div className="space-y-2 max-h-48 overflow-y-auto border rounded p-2">
                  {challengeHabits.length === 0 ? (
                    <p className="text-sm text-gray-400">No habits added</p>
                  ) : (
                    challengeHabits.map((ch) => (
                      <div
                        key={ch.habitId}
                        className="flex items-center justify-between bg-gray-50 p-2 rounded"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium">
                              {ch.habitTitle}
                            </p>
                            {ch.habitCountry && (
                              <span className="font-mono text-xs font-semibold bg-gray-100 px-1.5 py-0.5 rounded uppercase">
                                {ch.habitCountry}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500">
                            Requires {ch.requiredCompletions} completions
                          </p>
                        </div>
                        <Button
                          variant="tertriary"
                          className="w-fit"

                          onClick={() => handleRemoveHabit(ch.habitId)}
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
                <Button
                  variant="outline"

                  onClick={() => setShowAddHabitDialog(true)}
                  className="mt-2"
                >
                  + Add Habit
                </Button>
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={handleSaveSettings}
                  disabled={isSaving}
                  className="h-9 px-4"
                >
                  {isSaving ? 'Saving...' : 'Save'}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setIsEditing(false)}
                  className="h-9 px-4"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => setShowNarrativeEditor(true)}
            className="h-9 px-4"
          >
            Edit Stage Narratives
          </Button>
          <Button
            variant="tertriary"
            onClick={handleDelete}
            disabled={isSaving}
            className="text-red-500 hover:bg-red-50 h-9 px-4"
          >
            <Trash2 className="w-4 h-4 mr-2" /> Delete Challenge
          </Button>
          <Button
            onClick={handleCreateNode}
            variant="secondary"
            className="h-9 px-4"
          >
            Add Node
          </Button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 relative">
          <ChallengeGraph
            nodesData={nodes || []}
            startNodeId={challenge.startNodeId}
            challengeId={challengeId}
            onNodeSelect={setSelectedNodeId}
            onConnect={handleConnect}
          />
        </div>
        <NodeEditorPanel
          nodeId={selectedNodeId}
          challengeId={challengeId}
          startNodeId={challenge.startNodeId}
          allNodes={nodes || []}
          onClose={() => setSelectedNodeId(null)}
          onUpdate={() => {
            refetchNodes()
          }}
          onStartNodeChange={() => {
            refetchChallenge()
          }}
        />
      </div>

      <Dialog open={showNarrativeEditor} onOpenChange={setShowNarrativeEditor}>
        <DialogContent className="max-w-4xl! w-full max-h-[90vh] flex flex-col">
          <h2 className="text-2xl font-bold">Stage Narratives</h2>
          <div className="p-6 overflow-y-auto flex-1">
            <NarrativeStagesEditor
              stages={narrativeStages}
              onChange={setNarrativeStages}
              contentStorageKey={`Challenge/${challengeId}/${challenge.country || 'gb'}`}
            />
          </div>
          <div className="p-6 border-t flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setShowNarrativeEditor(false)}
              className="h-9 px-4"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveNarratives}
              disabled={isSaving}
              className="h-9 px-4"
            >
              {isSaving ? 'Saving...' : 'Save Narratives'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddHabitDialog} onOpenChange={setShowAddHabitDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Habit to Challenge</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-bold text-gray-400">
                Select Habit
              </label>
              <Combobox
                items={
                  habits?.map((h) => ({
                    label: `${h.title} (${h.country.toUpperCase()})`,
                    value: h.id,
                  })) || []
                }
                value={newHabitId}
                onChange={(v) => setNewHabitId(v.toString())}
                placeholder="Select habit"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-bold text-gray-400">
                Required Completions
              </label>
              <Input
                type="number"
                value={newHabitCompletions}
                onChange={(e) => setNewHabitCompletions(Number(e.target.value))}
                className="h-9"
                placeholder="e.g. 30"
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleAddHabit} className="h-9 flex-1">
                Add Habit
              </Button>
              <Button
                variant="secondary"
                onClick={() => setShowAddHabitDialog(false)}
                className="h-9"
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}