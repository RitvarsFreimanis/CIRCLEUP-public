import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Link, useMatches } from '@tanstack/react-router'
import { TransitionsEditor } from './TransitionsEditor'
import { GuidancePanelEditor } from './GuidancePanelEditor'
import type { JSONContent } from '@tiptap/react'
import type { GuidancePanel } from '@/types/content'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { Textarea } from '@/components/atoms/Textarea'
import { Checkbox } from '@/components/atoms/Checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/Select.tsx'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/atoms/Tabs.tsx'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import {
  updateMultipleParentTransitions,
  updateTargetNodeBacklinks,
  validateAndProcessTransitions,
} from '@/utils/transitionHelpers'
import { calculateExpectedStageFromGraph } from '@/utils/calculateExpectedStage'

interface NodeEditorPanelProps {
  nodeId: string | null
  challengeId: string
  startNodeId?: string
  allNodes: Array<any>
  onClose: () => void
  onUpdate: () => void
  onStartNodeChange: () => void
}

function convertLegacyToTiptap(h1?: string, p?: string): JSONContent | null {
  const nodes: Array<JSONContent> = []
  if (h1) {
    nodes.push({
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: h1 }],
    })
  }
  if (p) {
    nodes.push({
      type: 'paragraph',
      content: [{ type: 'text', text: p }],
    })
  }
  if (nodes.length === 0) return null
  return { type: 'doc', content: nodes }
}

const NODE_TYPES = [
  'task',
  'article',
  'quiz',
  'diagnostic_quiz',
  'ile',
  'map',
  'habit_selection',
  'commitment',
]

export function NodeEditorPanel({
  nodeId,
  challengeId,
  startNodeId,
  allNodes,
  onClose,
  onUpdate,
  onStartNodeChange,
}: NodeEditorPanelProps) {
  const { t } = useTranslation('admin')
  const context = useMatches()[0].context
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [debugStage, setDebugStage] = useState<string>('')
  const [debugLoading, setDebugLoading] = useState(false)
  const [clearingHabit, setClearingHabit] = useState(false)
  const [wipingProgress, setWipingProgress] = useState(false)

  // Form state
  const [type, setType] = useState('')
  const [contentCode, setContentCode] = useState('')
  const [challengeCountry, setChallengeCountry] = useState('gb')
  const [transitions, setTransitions] = useState<Array<any>>([])
  const [guidanceTop, setGuidanceTop] = useState<GuidancePanel | null>(null)
  const [guidanceBottom, setGuidanceBottom] = useState<GuidancePanel | null>(
    null,
  )
  const [mapGuidanceText, setMapGuidanceText] = useState('')
  const [mapButtonText, setMapButtonText] = useState('')
  const [commitmentTitle, setCommitmentTitle] = useState('')
  const [commitmentText, setCommitmentText] = useState('')
  // Dashboard config state
  const [dashboardTasks, setDashboardTasks] = useState<
    Array<{ taskCode: string }>
  >([])
  const [dashboardImage, setDashboardImage] = useState('')
  const [dashboardImageText, setDashboardImageText] = useState('')
  const [availableTasks, setAvailableTasks] = useState<
    Array<{ code: string; name?: string }>
  >([])
  const [calculatingStage, setCalculatingStage] = useState(false)
  const [previousNodeId, setPreviousNodeId] = useState<string | null>(null)

  useEffect(() => {
    if (challengeId) {
      amplifyClient.models.Challenge.get({ id: challengeId }).then(
        ({ data }) => {
          if (data?.country) {
            setChallengeCountry(data.country)
          }
        },
      )
    }
  }, [challengeId])

  // Fetch available tasks for the country
  useEffect(() => {
    if (challengeCountry) {
      amplifyClient.models.ContentTask.list({
        filter: { country: { eq: challengeCountry } },
        limit: 10000000,
      }).then(({ data }) => {
        if (data) {
          setAvailableTasks(
            data.map((task: any) => ({
              code: task.code,
              name: task.taskName || task.code,
            })),
          )
        }
      })
    }
  }, [challengeCountry])

  useEffect(() => {
    if (nodeId) {
      setLoading(true)
      amplifyClient.models.ChallengeNode.get({ id: nodeId }).then(
        ({ data }) => {
          if (data) {
            // setNode(data)
            setType(data.type || '')
            setContentCode(data.contentCode)

            let parsedTransitions = []
            try {
              parsedTransitions =
                typeof data.transitions === 'string'
                  ? JSON.parse(data.transitions)
                  : data.transitions
            } catch (e) { }

            setTransitions(
              Array.isArray(parsedTransitions) ? parsedTransitions : [],
            )

            let parsedGuidance: any = null
            try {
              parsedGuidance =
                typeof data.guidance === 'string'
                  ? JSON.parse(data.guidance)
                  : data.guidance
            } catch (e) { }

            if (parsedGuidance) {
              if (parsedGuidance.top || parsedGuidance.bottom) {
                setGuidanceTop(parsedGuidance.top || null)
                setGuidanceBottom(parsedGuidance.bottom || null)
              } else if (parsedGuidance.h1 || parsedGuidance.p) {
                const legacyContent = convertLegacyToTiptap(
                  parsedGuidance.h1,
                  parsedGuidance.p,
                )
                const legacyPanel: GuidancePanel = {
                  content: legacyContent,

                }
                const pos = data.guidancePosition || 'start'
                setGuidanceTop(pos === 'start' ? legacyPanel : null)
                setGuidanceBottom(pos === 'end' ? legacyPanel : null)
              } else {
                setGuidanceTop(null)
                setGuidanceBottom(null)
              }
              setMapGuidanceText(parsedGuidance.guidanceText || '')
              setMapButtonText(parsedGuidance.buttonText || '')
              setCommitmentTitle(parsedGuidance.commitmentTitle || '')
              setCommitmentText(parsedGuidance.commitmentText || '')
            } else {
              setGuidanceTop(null)
              setGuidanceBottom(null)
              setMapGuidanceText('')
              setMapButtonText('')
              setCommitmentTitle('')
              setCommitmentText('')
            }

            // Parse dashboard config if present
            let parsedDashboardConfig: any = null
            try {
              parsedDashboardConfig =
                typeof data.dashboardConfig === 'string'
                  ? JSON.parse(data.dashboardConfig)
                  : data.dashboardConfig
            } catch (e) { }

            if (parsedDashboardConfig) {
              const tasksArray = parsedDashboardConfig.tasksToComplete || []
              // Convert array of strings to array of objects
              setDashboardTasks(
                tasksArray.map((code: string) => ({ taskCode: code })),
              )
              setDashboardImage(parsedDashboardConfig.image || '')
              setDashboardImageText(parsedDashboardConfig.imageText || '')
            } else {
              setDashboardTasks([])
              setDashboardImage('')
              setDashboardImageText('')
            }

            setPreviousNodeId(data.previousNodeId || null)
          }
          setLoading(false)
        },
      )
    } else {
      // Reset for create mode if we were to support it here,
      // but currently this panel is invoked on selection.
      // setNode(null)
    }
  }, [nodeId])

  const handleSave = async () => {
    if (!nodeId) return
    setSaving(true)
    try {
      // Validate setStage is present for dashboard and diagnostic_quiz
      if (type === 'dashboard' || type === 'diagnostic_quiz') {
        const missingStage = transitions.some(
          (t) =>
            t.setStage === undefined ||
            t.setStage === null ||
            t.setStage === '',
        )
        if (missingStage) {
          toast.error(t('validationFailed'), {
            description: t('allTransitionsMustHaveStage'),
          })
          setSaving(false)
          return
        }
      }

      // Validate and process transitions
      const processedTransitions = validateAndProcessTransitions(
        transitions,
        allNodes,
        type,
      )

      let guidanceData: string | null = null

      if (type === 'article' && (guidanceTop || guidanceBottom)) {
        guidanceData = JSON.stringify({
          top: guidanceTop || undefined,
          bottom: guidanceBottom || undefined,
        })
      } else if (type === 'map' && (mapGuidanceText || mapButtonText)) {
        guidanceData = JSON.stringify({
          guidanceText: mapGuidanceText || undefined,
          buttonText: mapButtonText || undefined,
        })
      } else if (type === 'commitment' && (commitmentTitle || commitmentText)) {
        guidanceData = JSON.stringify({
          commitmentTitle: commitmentTitle || undefined,
          commitmentText: commitmentText || undefined,
        })
      }

      let dashboardConfigData: string | null = null
      if (type === 'dashboard') {
        dashboardConfigData = JSON.stringify({
          tasksToComplete: dashboardTasks.map((t) => t.taskCode),
          image: dashboardImage || undefined,
          imageText: dashboardImageText || undefined,
        })
      }

      const { errors } = await amplifyClient.models.ChallengeNode.update({
        id: nodeId,
        type: type as any,
        contentCode,
        transitions: JSON.stringify(processedTransitions),
        guidance: guidanceData,

        guidancePosition: null,
      })
      if (errors) {
        throw new Error(errors[0].errorType)
      }

      // Update previousNodeId on target nodes based on allowBackNavigation
      await updateTargetNodeBacklinks(nodeId, processedTransitions)

      // Fetch latest node state before checking multiple parents
      const updatedNodes = await listAll(
        amplifyClient.models.ChallengeNode.list,
        { filter: { challengeId: { eq: challengeId } } },
      )

      // Update all nodes pointing to targets with multiple parents
      await updateMultipleParentTransitions(updatedNodes, nodeId)

      onUpdate()
      toast.success(t('updateSuccessful'))
    } catch (e) {
      console.error(e)
      alert(t('failedToUpdateNode'))
      toast.error(t('failedToUpdateNode'), {
        description: String(e),
      })
    } finally {
      setSaving(false)
    }
  }

  const handleSetStartNode = async (isStartNode: boolean) => {
    if (!nodeId) return

    if (!isStartNode && startNodeId === nodeId) {
      toast.error(t('cannotUnsetStartingNode'), {
        description: t('changeStartingNodeDescription'),
      })
      return
    }

    if (!isStartNode) {
      return
    }

    setSaving(true)
    try {
      const { errors } = await amplifyClient.models.Challenge.update({
        id: challengeId,
        startNodeId: nodeId,
      })

      if (errors) {
        throw new Error(errors[0].errorType)
      }

      onStartNodeChange()
      toast.success(t('setAsStartingNode'))
    } catch (e) {
      console.error(e)
      toast.error(t('failedToUpdateStartNode'), {
        description: String(e),
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDebugSetProgress = async () => {
    if (!nodeId || !context.userId) return

    setDebugLoading(true)
    try {
      const { data } = await amplifyClient.models.UserChallengeData.get({
        userId: context.userId,
        challengeId: challengeId,
      })

      const updateData: any = {
        userId: context.userId,
        challengeId: challengeId,
        currentNodeId: nodeId,
        active: true,
        pendingLca: false,
        pendingNarrative: false,
        pendingStoryPrompt: false,
      }

      if (debugStage !== '') {
        const stageNum = parseInt(debugStage, 10)
        if (!isNaN(stageNum)) {
          updateData.stage = stageNum
        }
      }

      if (data) {
        const { errors } =
          await amplifyClient.models.UserChallengeData.update(updateData)

        if (errors) {
          throw new Error(errors[0].errorType)
        }
      } else {
        const { errors } =
          await amplifyClient.models.UserChallengeData.create(updateData)

        if (errors) {
          throw new Error(errors[0].errorType)
        }
      }

      toast.success(t('debugProgressUpdated'), {
        description: `${t('setToNode')} ${nodeId}${debugStage !== '' ? ` (${t('stage')} ${debugStage})` : ''}`,
      })
    } catch (e) {
      console.error(e)
      toast.error(t('failedToUpdateProgress'), {
        description: String(e),
      })
    } finally {
      setDebugLoading(false)
    }
  }

  const handleClearHabitChoice = async () => {
    if (!context.userId) return

    setClearingHabit(true)
    try {
      const { data } = await amplifyClient.models.UserChallengeData.get({
        userId: context.userId,
        challengeId: challengeId,
      })

      if (!data) {
        toast.error('No challenge data found for this user')
        return
      }

      const { errors } = await amplifyClient.models.UserChallengeData.update({
        userId: context.userId,
        challengeId: challengeId,
        selectedHabitId: null,
        waitingForHabitCompletion: false,
      })

      if (errors) {
        throw new Error(errors[0].errorType)
      }

      toast.success('Habit choice cleared', {
        description: 'User can now select a habit again',
      })
    } catch (e) {
      console.error(e)
      toast.error('Failed to clear habit choice', {
        description: String(e),
      })
    } finally {
      setClearingHabit(false)
    }
  }

  const handleWipeProgress = async () => {
    if (!context.userId) return

    if (
      !confirm(
        'Are you sure you want to wipe all progress for this challenge? This cannot be undone.',
      )
    ) {
      return
    }

    setWipingProgress(true)
    try {
      const { data } = await amplifyClient.models.UserChallengeData.get({
        userId: context.userId,
        challengeId: challengeId,
      })

      if (!data) {
        toast.error('No challenge data found for this user')
        return
      }

      const { errors } = await amplifyClient.models.UserChallengeData.delete({
        userId: context.userId,
        challengeId: challengeId,
      })

      if (errors) {
        throw new Error(errors[0].errorType)
      }

      const taskProgressRecords = (await listAll(
        amplifyClient.models.UserTaskProgress.list,
        {
          filter: {
            userId: { eq: context.userId },
            challengeId: { eq: challengeId },
          },
        },
      )) as any[]

      if (taskProgressRecords.length > 0) {
        await Promise.all(
          taskProgressRecords.map((record) =>
            amplifyClient.models.UserTaskProgress.delete({
              userId: record.userId,
              taskCode: record.taskCode,
              taskCountry: record.taskCountry,
              challengeId: record.challengeId,
            }),
          ),
        )
      }

      if (data.selectedHabitId) {
        await amplifyClient.models.UserHabitProgress.delete({
          userId: context.userId,
          habitId: data.selectedHabitId,
        })
      }

      toast.success('Progress wiped', {
        description: 'All challenge and task progress has been deleted',
      })
    } catch (e) {
      console.error(e)
      toast.error('Failed to wipe progress', {
        description: String(e),
      })
    } finally {
      setWipingProgress(false)
    }
  }

  if (!nodeId) {
    return (
      <div className="p-4 bg-gray-50 border-l h-full">
        <p className="text-gray-500">Select a node to edit details.</p>
      </div>
    )
  }

  if (loading) return <div className="p-4">Loading node data...</div>

  return (
    <div className="w-96 border-l bg-white flex flex-col h-full shadow-xl">
      <div className="p-4 border-b flex justify-between items-center bg-gray-50">
        <h3 className="font-semibold text-lg whitespace-nowrap">Edit Node</h3>
        <Button variant="outline" className="w-fit" onClick={onClose}>
          Close
        </Button>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <Tabs defaultValue="structure">
          <TabsList className="w-full mb-4">
            <TabsTrigger value="structure" className="flex-1">
              Structure
            </TabsTrigger>
            <TabsTrigger value="content" className="flex-1">
              Content
            </TabsTrigger>
          </TabsList>

          <TabsContent value="structure" className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase text-gray-400">
                Node ID
              </label>
              <div className="flex gap-2">
                <Input
                  value={nodeId}
                  readOnly
                  className="h-8 bg-gray-50 font-mono text-xs"
                />
                <Button
                  variant="secondary"
                  className="h-8 px-2 w-auto text-xs"
                  onClick={() => {
                    navigator.clipboard.writeText(nodeId)
                    alert('Copied ID to clipboard')
                  }}
                >
                  Copy
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Type</label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger>
                  <SelectValue placeholder={t('selectType')} />
                </SelectTrigger>
                <SelectContent>
                  {NODE_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {type != 'map' &&
              type != 'habit_selection' &&
              type != 'commitment' && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Content Code</label>
                  <Input
                    value={contentCode}
                    onChange={(e) => setContentCode(e.target.value)}
                  />
                  <p className="text-xs text-gray-500">
                    References the specific content ID (e.g. article-1)
                  </p>
                </div>
              )}

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="startNode"
                  checked={startNodeId === nodeId}
                  onCheckedChange={(checked) =>
                    handleSetStartNode(checked as boolean)
                  }
                  disabled={saving}
                />
                <label
                  htmlFor="startNode"
                  className="text-sm font-medium cursor-pointer"
                >
                  Set as starting node
                </label>
              </div>
            </div>

            <div className={`${type != 'article' && 'hidden'} space-y-2`}>
              <label className="text-sm font-medium">Guidance</label>
              <div className="space-y-3">
                <GuidancePanelEditor
                  label="Top Guidance"
                  panel={guidanceTop}
                  onPanelChange={setGuidanceTop}
                  contentStorageKey={`guidance/${contentCode}/${challengeCountry}/top`}
                />
                <GuidancePanelEditor
                  label="Bottom Guidance"
                  panel={guidanceBottom}
                  onPanelChange={setGuidanceBottom}
                  contentStorageKey={`guidance/${contentCode}/${challengeCountry}/bottom`}
                />
              </div>
              <p className="text-xs text-gray-500">
                Optional guidance sections for article nodes.
              </p>
            </div>

            <div className={`${type != 'map' && 'hidden'} space-y-2`}>
              <label className="text-sm font-medium">Guidance</label>
              <div className="bg-gray-50 border rounded-md p-3 space-y-3">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-gray-700">
                    Guidance Text
                  </label>
                  <Textarea
                    value={mapGuidanceText}
                    onChange={(e) => setMapGuidanceText(e.target.value)}
                    placeholder="e.g. Let's get active and participate in a hands-on tutorial"
                    className="h-20"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-gray-700">
                    Button Text
                  </label>
                  <Input
                    value={mapButtonText}
                    onChange={(e) => setMapButtonText(e.target.value)}
                    placeholder="e.g. Let's get active!"
                    className="h-8"
                  />
                </div>
              </div>
              <p className="text-xs text-gray-500">
                Optional guidance for map nodes. Leave fields empty to use
                default text.
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Transitions</label>
              <TransitionsEditor
                transitions={transitions}
                nodeType={type}
                allNodes={allNodes}
                challengeId={challengeId}
                onChange={setTransitions}
              />
              <p className="text-xs text-gray-500">
                Define next nodes based on conditions.
              </p>
            </div>

            {import.meta.env.VITE_SHOW_NODE_DEBUG === 'true' && (
              <div className="space-y-2">
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <Input
                      type="number"
                      value={debugStage}
                      onChange={(e) => setDebugStage(e.target.value)}
                      placeholder="Stage"
                      className="h-8 bg-yellow-50 border-yellow-300"
                    />
                  </div>
                  <Button
                    onClick={handleDebugSetProgress}
                    disabled={debugLoading}
                    variant="secondary"
                    className="h-8 px-3 text-xs bg-yellow-100 hover:bg-yellow-200 text-yellow-900 border-yellow-300 w-fit"
                  >
                    {debugLoading ? '...' : 'Jump'}
                  </Button>
                </div>
                <Button
                  onClick={handleClearHabitChoice}
                  disabled={clearingHabit}
                  variant="secondary"
                  className="h-8 px-3 text-xs bg-orange-100 hover:bg-orange-200 text-orange-900 border-orange-300 w-full"
                >
                  {clearingHabit ? '...' : 'Clear Habit Choice'}
                </Button>
                <Button
                  onClick={handleWipeProgress}
                  disabled={wipingProgress}
                  variant="secondary"
                  className="h-8 px-3 text-xs bg-red-100 hover:bg-red-200 text-red-900 border-red-300 w-full"
                >
                  {wipingProgress ? '...' : 'Wipe All Progress'}
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="content" className="space-y-4">
            {type === 'commitment' ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Title</label>
                  <Input
                    value={commitmentTitle}
                    onChange={(e) => setCommitmentTitle(e.target.value)}
                    placeholder="Are you ready for commitment?"
                    className="h-8"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Commitment Text</label>
                  <Textarea
                    value={commitmentText}
                    onChange={(e) => setCommitmentText(e.target.value)}
                    placeholder="For the next three weeks, I will try to..."
                    className="h-24"
                  />
                </div>
              </div>
            ) : type === 'dashboard' ? (
              <>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Required Tasks</label>
                  <div className="space-y-2">
                    {dashboardTasks.map((task, index) => (
                      <div
                        key={index}
                        className="p-3 border rounded-md bg-white space-y-2 relative group"
                      >
                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            variant="tertriary"
                            onClick={() => {
                              setDashboardTasks(
                                dashboardTasks.filter((_, i) => i !== index),
                              )
                            }}
                            className="h-8 w-8 p-0"
                            title="Remove task"
                          >
                            <span className="text-red-500">✕</span>
                          </Button>
                        </div>

                        <div>
                          <label className="text-xs font-medium text-gray-500">
                            Task
                          </label>
                          <Select
                            value={task.taskCode}
                            onValueChange={(newTaskCode) => {
                              const newTasks = [...dashboardTasks]
                              newTasks[index] = { taskCode: newTaskCode }
                              setDashboardTasks(newTasks)
                            }}
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {availableTasks.map((availTask) => (
                                <SelectItem
                                  key={availTask.code}
                                  value={availTask.code}
                                >
                                  {availTask.code}: {availTask.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    ))}
                  </div>

                  <Button
                    variant="outline"
                    onClick={() => {
                      setDashboardTasks([...dashboardTasks, { taskCode: '' }])
                    }}
                    className="w-full text-xs border-dashed"
                  >
                    <span className="mr-1">+</span> Add Task
                  </Button>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Dashboard Image</label>
                  <Input
                    value={dashboardImage}
                    onChange={(e) => setDashboardImage(e.target.value)}
                    placeholder="Optional: image URL for dashboard display"
                    className="h-8"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Image Alt Text</label>
                  <Input
                    value={dashboardImageText}
                    onChange={(e) => setDashboardImageText(e.target.value)}
                    placeholder="Descriptive text for the image"
                    className="h-8"
                  />
                </div>
              </>
            ) : (
              <div className="bg-blue-50 p-4 rounded-md border border-blue-100 text-blue-800 space-y-3">
                <p className="text-sm font-medium">Edit Content for {type}</p>
                <p className="text-xs">
                  To edit the actual content (questions, text, etc.), go to the
                  content editor.
                </p>
                <Link
                  to={'/admin/content/$type/$code/$country'}
                  params={{
                    type: `Content${type
                      .split('_')
                      .map(
                        (part) => part.charAt(0).toUpperCase() + part.slice(1),
                      )
                      .join('')}`,
                    code: contentCode,
                    country: challengeCountry,
                  }}
                  className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 py-2 w-full"
                >
                  Go to Content Editor
                </Link>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <div className="p-4 border-t bg-gray-50 flex flex-col gap-2">
        <Button onClick={handleSave} disabled={saving} className="w-full">
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
        <Button
          variant="tertriary"
          className="text-red-500 hover:text-red-600 hover:bg-red-50"
          onClick={async () => {
            if (
              confirm(
                'Are you sure you want to delete this node? This will also remove all transitions pointing to it. This cannot be undone.',
              )
            ) {
              setSaving(true)
              try {
                // First, remove all transitions pointing to this node from other nodes
                for (const node of allNodes) {
                  if (node.id === nodeId) continue // Skip the node being deleted

                  let nodeTransitions: Array<any> = []
                  try {
                    nodeTransitions =
                      typeof node.transitions === 'string'
                        ? JSON.parse(node.transitions)
                        : Array.isArray(node.transitions)
                          ? node.transitions
                          : []
                  } catch (e) {
                    continue
                  }

                  // Filter out transitions pointing to the deleted node
                  const filteredTransitions = nodeTransitions.filter(
                    (t: any) => t.targetNodeId !== nodeId,
                  )

                  // Update if any transitions were removed
                  if (filteredTransitions.length !== nodeTransitions.length) {
                    await amplifyClient.models.ChallengeNode.update({
                      id: node.id,
                      transitions: JSON.stringify(filteredTransitions),
                    })
                  }
                }

                // Now delete the node
                await amplifyClient.models.ChallengeNode.delete({ id: nodeId })
                toast.success(t('nodeDeleted'), {
                  description: t('allIncomingTransitionsRemoved'),
                })
                onUpdate()
                onClose()
              } catch (e) {
                console.error(e)
                toast.error(t('failedToDeleteNode'), {
                  description: String(e),
                })
              } finally {
                setSaving(false)
              }
            }
          }}
        >
          Delete Node
        </Button>
      </div>
    </div>
  )
}
