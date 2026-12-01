import { useHabitChallengeSlots } from '@/hooks/useHabitChallengeSlots'
import { openChallengeLca } from '@/utils/lcaDialog'
import { useCompletedTaskLca } from '@/hooks/useCompletedTaskLca'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { LoadingSpinner } from '../atoms/LoadingSpinner'

import type { Schema } from '@/../amplify/data/resource'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { useContentByType } from '@/hooks/useContent'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'
import { TaskStep } from '@/components/organisms/TaskStep'

type UserTaskProgress = Schema['UserTaskProgress']['type']
type PersonalTaskProgress = Schema['PersonalTaskProgress']['type']
type PersonalTask = Schema['PersonalTask']['type']

interface TaskCardProps {
  taskCode: string
  taskCountry: string
  userId: string
  challengeId?: string
  onTaskCompleteChange?: (isComplete: boolean) => void
  onTutorialDetected?: (isTutorial: boolean) => void
  onStart?: () => void
  autoStart?: boolean
  selectedHabitId?: string
}

export const TaskCard = ({
  taskCode,
  taskCountry,
  userId,
  onTaskCompleteChange,
  onTutorialDetected,
  onStart,
  challengeId,
  autoStart = false,
  selectedHabitId,
}: TaskCardProps) => {
  const router = useRouter()
  const lcaFollowup = useCompletedTaskLca(userId)
  const queryClient = useQueryClient()
  const { t } = useTranslation(['challenges', 'common'])
  const { data: contentBlock, isLoading: contentLoading } = useContentByType({
    type: 'task',
    code: taskCode,
    country: taskCountry,
    enabled: !!challengeId,
  })
  const taskBlock = contentBlock
  const task =
    taskBlock?.block_data.type === 'task'
      ? taskBlock.block_data.data
      : undefined

  const [personalTask, setPersonalTask] = useState<PersonalTask | null>(null)
  const [userTaskProgress, setUserTaskProgress] = useState<
    UserTaskProgress | PersonalTaskProgress | null
  >(null)
  const [userTaskLoading, setUserTaskLoading] = useState(true)
  const [userTaskProgressLoading, setUserTaskProgressLoading] = useState(true)

  useHabitChallengeSlots(
    challengeId || '',
    !!challengeId &&
      !!task?.tutorial &&
      !!userTaskProgress &&
      !userTaskLoading &&
      !userTaskProgressLoading,
  )

  const [isUpdatingStep, setIsUpdatingStep] = useState(false)
  const [isCompletingTask, setIsCompletingTask] = useState(false)
  const completionPromise = useRef<Promise<void> | null>(null)
  const completeTask = () => {
    if (completionPromise.current) return completionPromise.current
    if (!challengeId) return Promise.resolve()
    setIsCompletingTask(true)
    completionPromise.current = (async () => {
      // Save task completion independently. The existing task-node CONTINUE
      // request creates LCA through the already-deployed progression handler.
      const result = await amplifyClient.models.UserTaskProgress.update({
        userId,
        taskCode,
        taskCountry,
        challengeId,
        completed: true,
        completedAt: new Date().toISOString(),
      })
      if (result.errors?.length) throw new Error(result.errors[0].message)
      if (!result.data?.completed)
        throw new Error('Task completion was not confirmed')
      // Keep this confirmed mutation result. A post-save reload clears the
      // parent's completion flag and can lose it if that read is stale or fails.
      setUserTaskProgress(result.data as UserTaskProgress)
      invalidateDashboardQueries()
      // Guided task nodes queue reflection on Continue, as before. Other entry
      // points have no Continue action, so queue it here without moving the node.
      if (
        router.state.location.pathname.replace(/\/+$/, '') !==
        `/challenges/${challengeId}/nodes/task`
      ) {
        await lcaFollowup.record({ challengeId, taskCode, taskCountry })
      }
    })().finally(() => {
      completionPromise.current = null
      setIsCompletingTask(false)
    })
    return completionPromise.current
  }
  const [stepAnswers, setStepAnswers] = useState<Record<string, any>>({})
  const [expandedStepIndex, setExpandedStepIndex] = useState<number | null>(0)

  const invalidateDashboardQueries = () => {
    for (const key of [
      'challenge-panel',
      'challenge-requirements',
      'challenge-group-task-summary',
      'user-task-progress-for-challenge',
      'dashboard-tasks-content',
    ]) {
      void queryClient.invalidateQueries({ queryKey: [key] })
    }
    queryClient.invalidateQueries({ queryKey: ['challengeTasks'] })
    queryClient.invalidateQueries({ queryKey: ['challenge-progress'] })
  }

  async function loadUserTask() {
    setUserTaskLoading(true)
    setUserTaskProgressLoading(true)
    setUserTaskProgress(null)
    setStepAnswers({})
    onTaskCompleteChange?.(false)
    try {
      if (challengeId) {
        const { data: taskProgress } =
          await amplifyClient.models.UserTaskProgress.get({
            userId,
            taskCode,
            taskCountry,
            challengeId,
          })

        if (taskProgress) {
          setUserTaskProgress(taskProgress as UserTaskProgress)
          const submissions =
            typeof taskProgress.stepSubmissions === 'string'
              ? JSON.parse(taskProgress.stepSubmissions)
              : taskProgress.stepSubmissions || {}
          setStepAnswers(submissions)

          const firstUnanswered = Object.keys(submissions).length
          setExpandedStepIndex(firstUnanswered)

          if (taskProgress.completed) {
            onTaskCompleteChange?.(true)
          }
        }
      } else {
        const { data: personalTaskData } =
          await amplifyClient.models.PersonalTask.get({
            id: taskCode,
          })

        if (personalTaskData) {
          setPersonalTask(personalTaskData as PersonalTask)

          const { data: taskProgress } =
            await amplifyClient.models.PersonalTaskProgress.get({
              userId,
              personalTaskId: taskCode,
            })

          if (taskProgress) {
            setUserTaskProgress(taskProgress as PersonalTaskProgress)
            const submissions =
              typeof taskProgress.stepSubmissions === 'string'
                ? JSON.parse(taskProgress.stepSubmissions)
                : taskProgress.stepSubmissions || {}
            setStepAnswers(submissions)

            const firstUnanswered = Object.keys(submissions).length
            setExpandedStepIndex(firstUnanswered)

            if (taskProgress.completed) {
              onTaskCompleteChange?.(true)
            }
          }
        }
      }
    } catch (error) {
      console.error('Failed to load user task progress:', error)
    } finally {
      setUserTaskLoading(false)
      setUserTaskProgressLoading(false)
    }
  }

  const handleStart = async () => {
    setUserTaskLoading(true)
    setUserTaskProgressLoading(true)
    setUserTaskProgress(null)
    setStepAnswers({})
    onTaskCompleteChange?.(false)
    try {
      if (challengeId) {
        await amplifyClient.models.UserTaskProgress.create({
          userId,
          taskCode,
          taskCountry,
          challengeId,
          completedSteps: 0,
          completed: false,
        })
      } else {
        await amplifyClient.models.PersonalTaskProgress.create({
          userId,
          personalTaskId: taskCode,
          completedSteps: 0,
          completed: false,
        })
      }

      await loadUserTask()
      onStart?.()
    } catch (error) {
      console.error('Failed to create task progress:', error)
      toast.error(t('failedToStartTask'))
    } finally {
      setUserTaskLoading(false)
      setUserTaskProgressLoading(false)
    }
  }

  useEffect(() => {
    loadUserTask()
  }, [taskCode, taskCountry, userId, challengeId])

  useEffect(() => {
    if (autoStart && !userTaskLoading && !userTaskProgress) {
      handleStart()
    }
  }, [autoStart, userTaskLoading, userTaskProgress])

  useEffect(() => {
    if (task && onTutorialDetected) {
      onTutorialDetected(!!task.tutorial)
    }
  }, [task])

  useEffect(() => {
    const listener = (event: Event) => {
      const result = (event as CustomEvent).detail?.task
      if (
        result?.userId !== userId ||
        result?.challengeId !== challengeId ||
        result?.taskCode !== taskCode ||
        result?.taskCountry !== taskCountry
      )
        return
      setUserTaskProgress(result)
      onTaskCompleteChange?.(!!result.completed)
    }
    const slotsListener = (event: Event) => {
      for (const task of (event as CustomEvent).detail?.tasks || [])
        listener(
          new CustomEvent('circleup:tutorial-selected', { detail: { task } }),
        )
    }
    window.addEventListener('circleup:habit-slots-synced', slotsListener)
    window.addEventListener('circleup:tutorial-selected', listener)
    return () => {
      window.removeEventListener('circleup:tutorial-selected', listener)
      window.removeEventListener('circleup:habit-slots-synced', slotsListener)
    }
  }, [userId, challengeId, taskCode, taskCountry, onTaskCompleteChange])

  const handleStepAnswer = async (stepIndex: number, value: any) => {
    setIsUpdatingStep(true)

    const updatedAnswers = { ...stepAnswers, [stepIndex.toString()]: value }
    setStepAnswers(updatedAnswers)

    const completedCount = Object.keys(updatedAnswers).length

    try {
      if (challengeId) {
        const result = await amplifyClient.models.UserTaskProgress.update({
          userId,
          taskCode,
          taskCountry,
          challengeId,
          stepSubmissions: JSON.stringify(updatedAnswers),
          completedSteps: completedCount,
        })
        if (result.errors?.length) throw new Error(result.errors[0].message)
      } else {
        const result = await amplifyClient.models.PersonalTaskProgress.update({
          userId,
          personalTaskId: taskCode,
          stepSubmissions: JSON.stringify(updatedAnswers),
          completedSteps: completedCount,
        })
        if (result.errors?.length) throw new Error(result.errors[0].message)
      }

      setExpandedStepIndex(stepIndex + 1)
    } catch (error) {
      console.error('Failed to update task progress:', error)
      toast.error(t('failedToUpdateStep'))
      loadUserTask()
    } finally {
      setIsUpdatingStep(false)
    }
  }

  const completed = userTaskProgress?.completed
  const isLoading = contentLoading || userTaskLoading || userTaskProgressLoading

  const steps = challengeId
    ? task?.steps || []
    : typeof personalTask?.steps === 'string'
      ? JSON.parse(personalTask.steps)
      : personalTask?.steps || []

  const taskName = challengeId ? task?.taskName : personalTask?.taskName

  const totalSteps = steps.length
  const answeredStepsCount = Object.keys(stepAnswers).length
  const allStepsAnswered = answeredStepsCount === totalSteps && totalSteps > 0

  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border bg-white p-4 shadow-5 w-full max-w-[480px]">
        <LoadingSpinner />
      </div>
    )
  }

  if (
    steps.length === 0 ||
    !taskCode ||
    (challengeId && !task) ||
    (!challengeId && !personalTask)
  ) {
    return (
      <div className="flex flex-col items-center gap-4">
        <Text variant="h3" className="text-black!">
          {t('taskNotFound')}
        </Text>
        <Text variant="ui-label">code: {taskCode}</Text>
      </div>
    )
  }

  if (!userTaskProgress && !completed)
    return (
      <div className="rounded-2xl border bg-white p-4 shadow-5 w-full max-w-[480px]">
        <Text variant="h4" mobileVariant="h3" className="text-black! mb-4">
          {taskName}
        </Text>
        <Button
          className="w-fit"
          onClick={handleStart}
          disabled={userTaskLoading}
        >
          {t('startTask')}
        </Button>
      </div>
    )
  return (
    <>
      {lcaFollowup.feedback}
      {task?.introText && (
        <Text className="text-center mb-8">{task.introText}</Text>
      )}
      <div className="rounded-2xl border bg-white p-4 pt-8 shadow-5 w-full max-w-[480px]">
        <Text
          variant="h4"
          mobileVariant="h3"
          className="mb-6 pb-6 border-b text-center text-black!"
        >
          {taskName}
        </Text>

        {task?.tutorial && (
          <Text
            variant="body"
            className="mb-6 rounded-2xl bg-teal-50 p-4 text-primary"
          >
            {t('flow.habitGuideDescription')}
          </Text>
        )}

        {completed && (
          <div className="rounded-full py-2 px-3.5 border border-secondary w-fit box-border leading-0 mb-6">
            <Text variant="small" className="text-secondary!">
              {task?.tutorial
                ? t('flow.habitGoalReached')
                : t('common:completed')}
            </Text>
          </div>
        )}

        {!task?.tutorial && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <Text variant="small">{t('taskProgress')}</Text>
              <Text variant="ui-label" className="text-black!">
                {answeredStepsCount}/{totalSteps} {t('stepsCompleted')}
              </Text>
            </div>
            <div className="flex justify-between gap-6 ">
              {steps.map((_, i) => (
                <div
                  key={i}
                  className={`${stepAnswers[i.toString()] !== undefined ? 'bg-accent' : 'bg-border'} h-1 w-full rounded-full`}
                />
              ))}
            </div>
          </div>
        )}
        <div className="mt-8 space-y-3">
          {steps.map((step, i) => {
            const firstUnansweredIndex = steps.findIndex(
              (_, idx) => stepAnswers[idx.toString()] === undefined,
            )
            const currentStepIndex =
              firstUnansweredIndex === -1 ? steps.length : firstUnansweredIndex
            const canExpand = completed ? true : i <= currentStepIndex

            return (
              <TaskStep
                key={i}
                step={step}
                index={i}
                currentAnswer={stepAnswers[i.toString()]}
                onAnswer={handleStepAnswer}
                taskId={taskCode}
                userId={userId}
                isUpdating={isUpdatingStep}
                canExpand={canExpand}
                isExpanded={completed ? true : expandedStepIndex === i}
                onToggleExpand={() =>
                  setExpandedStepIndex(expandedStepIndex === i ? null : i)
                }
                readOnly={!!completed}
                isTutorial={!!task?.tutorial}
              />
            )
          })}
        </div>

        {((allStepsAnswered && !completed) || task?.tutorial) && (
          <Button
            className="w-full mt-6"
            variant={task?.tutorial ? 'outline' : undefined}
            disabled={isCompletingTask || isUpdatingStep}
            onClick={async () => {
              try {
                if (challengeId && task?.tutorial) {
                  const [nodes, state] = await Promise.all([
                    listAll(amplifyClient.models.ChallengeNode.list, {
                      filter: {
                        challengeId: { eq: challengeId },
                        type: { eq: 'task' },
                        contentCode: { eq: taskCode },
                      },
                    }),
                    amplifyClient.models.UserChallengeData.get({
                      userId,
                      challengeId,
                    }),
                  ])
                  if (state.errors?.length)
                    throw new Error(state.errors[0].message)
                  const source =
                    nodes.find(
                      (node) => node.id === state.data?.currentNodeId,
                    ) || nodes[0]
                  const requestId = source
                    ? `task:${source.id}`
                    : `task:group-task:${challengeId}:${taskCode}:${taskCountry}`
                  openChallengeLca({ challengeId, requestId })
                } else if (challengeId) {
                  await completeTask()
                  onTaskCompleteChange?.(true)
                  invalidateDashboardQueries()
                } else {
                  const result =
                    await amplifyClient.models.PersonalTaskProgress.update({
                      userId,
                      personalTaskId: taskCode,
                      completed: true,
                      completedAt: new Date().toISOString(),
                    })
                  if (result.errors?.length)
                    throw new Error(result.errors[0].message)
                  if (!result.data?.completed)
                    throw new Error('Task completion was not confirmed')
                  onTaskCompleteChange?.(true)
                  await loadUserTask()
                }
              } catch (error) {
                console.error('Failed to complete task:', error)
                toast.error(
                  t('failedToCompleteTask', {
                    defaultValue: 'Could not complete task',
                  }),
                  {
                    description:
                      error instanceof Error ? error.message : undefined,
                  },
                )
              }
            }}
          >
            {task?.tutorial
              ? t('flow.openHabitSavings')
              : t('common:completeTask')}
          </Button>
        )}
      </div>
    </>
  )
}
