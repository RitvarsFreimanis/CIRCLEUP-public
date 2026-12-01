import { useCompletedTaskLca } from '@/hooks/useCompletedTaskLca'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { LoadingSpinner } from '../atoms/LoadingSpinner'

import type { Schema } from '@/../amplify/data/resource'

import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { amplifyClient } from '@/utils/amplifyClient'
import { TaskStep } from '@/components/organisms/TaskStep'

type PersonalTaskProgress = Schema['PersonalTaskProgress']['type']
type PersonalTask = Schema['PersonalTask']['type']
type ContentTask = Schema['ContentTask']['type']

interface PersonalTaskCardProps {
  personalTask: PersonalTask
  userId: string
  country?: string
  onComplete?: () => void
  onStart?: () => void
}

export const PersonalTaskCard = ({
  personalTask,
  userId,
  country,
  onComplete,
  onStart,
}: PersonalTaskCardProps) => {
  const { t } = useTranslation(['challenges', 'common'])
  const lcaFollowup = useCompletedTaskLca(userId)

  const [userTaskProgress, setUserTaskProgress] =
    useState<PersonalTaskProgress | null>(null)
  const [userTaskLoading, setUserTaskLoading] = useState(true)
  const [isUpdatingStep, setIsUpdatingStep] = useState(false)
  const [isCompletingTask, setIsCompletingTask] = useState(false)
  const [stepAnswers, setStepAnswers] = useState<Record<string, any>>({})
  const [expandedStepIndex, setExpandedStepIndex] = useState<number | null>(0)

  const [contentTask, setContentTask] = useState<ContentTask | null>(null)
  const [contentTaskLoading, setContentTaskLoading] = useState(false)

  const resolvedCountry =
    country ||
    (personalTask as any).country ||
    (typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem('selectedCountry')
      : null) ||
    'gb'

  useEffect(() => {
    const loadContentTask = async () => {
      if (!personalTask.taskCode) {
        setContentTask(null)
        return
      }

      setContentTaskLoading(true)

      try {
        console.log('[PersonalTaskCard] loading ContentTask', {
          personalTaskId: personalTask.id,
          taskCode: personalTask.taskCode,
          propCountry: country,
          personalTaskCountry: (personalTask as any).country,
          sessionCountry:
            typeof sessionStorage !== 'undefined'
              ? sessionStorage.getItem('selectedCountry')
              : null,
          resolvedCountry,
        })

        const { data, errors } = await amplifyClient.models.ContentTask.get({
          code: personalTask.taskCode,
          country: resolvedCountry,
        })

        console.log('[PersonalTaskCard] ContentTask result', {
          personalTaskId: personalTask.id,
          taskCode: personalTask.taskCode,
          resolvedCountry,
          data,
          errors,
        })

        if (errors?.length) {
          console.error('Failed to load ContentTask:', errors)
          setContentTask(null)
          return
        }

        setContentTask(data ?? null)
      } catch (error) {
        console.error('Failed to load ContentTask:', error)
        setContentTask(null)
      } finally {
        setContentTaskLoading(false)
      }
    }

    loadContentTask()
  }, [personalTask.id, personalTask.taskCode, resolvedCountry, country])

  const displayTaskName = contentTask?.taskName || personalTask.taskName || '-'

  const steps = useMemo(() => {
    const sourceSteps =
      contentTask?.steps !== undefined
        ? contentTask.steps
        : personalTask.steps

    let parsedSteps: any = sourceSteps

    if (typeof parsedSteps === 'string') {
      try {
        parsedSteps = JSON.parse(parsedSteps)
      } catch {
        parsedSteps = []
      }
    }

    // protects against double-stringified JSON
    if (typeof parsedSteps === 'string') {
      try {
        parsedSteps = JSON.parse(parsedSteps)
      } catch {
        parsedSteps = []
      }
    }

    return Array.isArray(parsedSteps) ? parsedSteps : []
  }, [contentTask?.steps, personalTask.steps])

  async function loadUserTask() {
    setUserTaskLoading(true)
    try {
      const { data: taskProgress } =
        await amplifyClient.models.PersonalTaskProgress.get({
          userId,
          personalTaskId: personalTask.id,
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
          onComplete?.()
        }
      }
    } catch (error) {
      console.error('Failed to load user task progress:', error)
    } finally {
      setUserTaskLoading(false)
    }
  }

  useEffect(() => {
    loadUserTask()
  }, [personalTask.id, userId])

  const handleStepAnswer = async (stepIndex: number, value: any) => {
    setIsUpdatingStep(true)

    const updatedAnswers = { ...stepAnswers, [stepIndex.toString()]: value }
    setStepAnswers(updatedAnswers)

    const completedCount = Object.keys(updatedAnswers).length

    try {
      await amplifyClient.models.PersonalTaskProgress.update({
        userId,
        personalTaskId: personalTask.id,
        stepSubmissions: JSON.stringify(updatedAnswers),
        completedSteps: completedCount,
      })
      setExpandedStepIndex(stepIndex + 1)
    } catch (error) {
      console.error('Failed to update task progress:', error)
      toast.error(t('failedToUpdateStep'))
      loadUserTask()
    } finally {
      setIsUpdatingStep(false)
    }
  }

  const handleStart = async () => {
    setUserTaskLoading(true)
    try {
      await amplifyClient.models.PersonalTaskProgress.create({
        userId,
        personalTaskId: personalTask.id,
        completedSteps: 0,
        completed: false,
      })
      await loadUserTask()
      onStart?.()
    } catch (error) {
      console.error('Failed to create task progress:', error)
      toast.error(t('failedToStartTask'))
    } finally {
      setUserTaskLoading(false)
    }
  }

  const completed = userTaskProgress?.completed
  const isLoading = userTaskLoading || contentTaskLoading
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

  if (steps.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4">
        <Text variant="h3" className="text-black!">
          {t('taskNotFound')}
        </Text>
      </div>
    )
  }

  if (!userTaskProgress || completed) {
    return (
      <div className="rounded-2xl border bg-white p-4 shadow-5 w-full max-w-[480px]">
        {lcaFollowup.feedback}
        <Text variant="h4" mobileVariant="h3" className="text-black! mb-4">
          {displayTaskName}
        </Text>

        {completed ? (
          <div className="rounded-full py-2 px-3.5 border border-secondary w-fit box-border leading-0">
            <Text variant="small" className="text-secondary!">
              {t('completed')}
            </Text>
          </div>
        ) : (
          <Button
            className="w-fit"
            onClick={handleStart}
            disabled={userTaskLoading}
          >
            {t('startTask')}
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="rounded-2xl border bg-white p-4 pt-8 shadow-5 w-full max-w-[480px]">
      <Text
        variant="h4"
        mobileVariant="h3"
        className="mb-6 pb-6 border-b text-center text-black!"
      >
        {displayTaskName}
      </Text>

      <div>
        <div className="flex justify-between items-center mb-6">
          <Text variant="small">{t('taskProgress')}</Text>
          <Text variant="ui-label" className="text-black!">
            {answeredStepsCount}/{totalSteps} {t('stepsCompleted')}
          </Text>
        </div>

        <div className="flex justify-between gap-6">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`${stepAnswers[i.toString()] !== undefined ? 'bg-accent' : 'bg-border'} h-1 w-full rounded-full`}
            />
          ))}
        </div>
      </div>

      <div className="mt-8 space-y-3">
        {steps.map((step, i) => {
          const firstUnansweredIndex = steps.findIndex(
            (_, idx) => stepAnswers[idx.toString()] === undefined,
          )
          const currentStepIndex =
            firstUnansweredIndex === -1 ? steps.length : firstUnansweredIndex
          const canExpand = i <= currentStepIndex

          return (
            <TaskStep
              key={i}
              step={step}
              index={i}
              currentAnswer={stepAnswers[i.toString()]}
              onAnswer={handleStepAnswer}
              taskId={personalTask.id}
              userId={userId}
              isUpdating={isUpdatingStep}
              canExpand={canExpand}
              isExpanded={expandedStepIndex === i}
              onToggleExpand={() =>
                setExpandedStepIndex(expandedStepIndex === i ? null : i)
              }
            />
          )
        })}
      </div>

      {allStepsAnswered && (
        <Button
          className="w-full mt-6"
          disabled={isCompletingTask || isUpdatingStep}
          onClick={async () => {
            if (isCompletingTask) return
            setIsCompletingTask(true)
            try {
              const result = await amplifyClient.models.PersonalTaskProgress.update({
                userId,
                personalTaskId: personalTask.id,
                completed: true,
                completedAt: new Date().toISOString(),
              })
              if (result.errors?.length) throw new Error(result.errors[0].message)
              if (!result.data?.completed) throw new Error('Task completion was not confirmed')
              await loadUserTask()
              onComplete?.()
              await lcaFollowup.record({ personalTaskId: personalTask.id, taskCountry: resolvedCountry })
            } catch (error) {
              console.error('Failed to complete task:', error)
              toast.error(t('failedToCompleteTask', { defaultValue: 'Could not complete task' }), {
                description: error instanceof Error ? error.message : undefined,
              })
            } finally { setIsCompletingTask(false) }
          }}
        >
          {t('completeTask')}
        </Button>
      )}
    </div>
  )
}
