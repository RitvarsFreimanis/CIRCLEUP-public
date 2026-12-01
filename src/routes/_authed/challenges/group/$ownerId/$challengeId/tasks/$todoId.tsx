import { createFileRoute, useMatches } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import type { Schema } from 'amplify/data/resource'

import { Header } from '@/components/organisms/Header'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { TaskCard } from '@/components/organisms/TaskCard'
import { PersonalTaskCard } from '@/components/organisms/PersonalTaskCard'
import { amplifyClient } from '@/utils/amplifyClient'
import { listAll } from '@/utils/amplifyUtils'

export const Route = createFileRoute(
    '/_authed/challenges/group/$ownerId/$challengeId/tasks/$todoId',
)({
    component: RouteComponent,
})

type ChallengeGroupTodo = Schema['ChallengeGroupTodo']['type']
type ChallengeGroupTodoAssignment =
    Schema['ChallengeGroupTodoAssignment']['type']
type PersonalTask = Schema['PersonalTask']['type']
type PersonalTaskProgress = Schema['PersonalTaskProgress']['type']
type UserTaskProgress = Schema['UserTaskProgress']['type']
type ChallengeParticipant = Schema['ChallengeParticipant']['type']
type UserProfile = Schema['UserProfile']['type']

type AssignmentWithProgress = ChallengeGroupTodoAssignment & {
    profile?: UserProfile | null
    progress?: PersonalTaskProgress | UserTaskProgress | null
}

function RouteComponent() {
    const { t } = useTranslation(['challenges', 'common', 'profile'])
    const { ownerId, challengeId, todoId } = Route.useParams()
    const matches = useMatches()
    const { userId, userCountry } = matches[0].context

    const [todo, setTodo] = useState<ChallengeGroupTodo | null>(null)
    const [myAssignment, setMyAssignment] =
        useState<ChallengeGroupTodoAssignment | null>(null)
    const [personalTask, setPersonalTask] = useState<PersonalTask | null>(null)
    const [assignments, setAssignments] = useState<Array<AssignmentWithProgress>>(
        [],
    )
    const [loading, setLoading] = useState(true)

    const loadData = async (silent = false) => {
        if (!silent) setLoading(true)

        try {
            const { data: todoData, errors: todoErrors } =
                await amplifyClient.models.ChallengeGroupTodo.get({
                    id: todoId,
                })

            if (todoErrors?.length || !todoData) {
                toast.error(t('challenges:taskNotFound'))
                setTodo(null)
                return
            }

            setTodo(todoData)

            const allAssignments = (await listAll(
                amplifyClient.models.ChallengeGroupTodoAssignment.list,
                {
                    filter: {
                        todoId: { eq: todoId },
                    },
                },
            )) as Array<ChallengeGroupTodoAssignment>

            const currentAssignment =
                allAssignments.find((assignment) => assignment.userId === userId) || null

            setMyAssignment(currentAssignment)

            if (!currentAssignment) {
                toast.error(t('challenges:notPartOfChallengeGroup'))
                return
            }

            if (
                currentAssignment.sourceType === 'PERSONAL_TASK' &&
                currentAssignment.personalTaskId
            ) {
                const { data: personalTaskData } =
                    await amplifyClient.models.PersonalTask.get({
                        id: currentAssignment.personalTaskId,
                    })

                setPersonalTask(personalTaskData)
            }

            const assignmentsWithProgress = await Promise.all(
                allAssignments.map(async (assignment) => {
                    const { data: profile } = await amplifyClient.models.UserProfile.get({
                        id: assignment.userId,
                    })

                    if (
                        assignment.sourceType === 'PERSONAL_TASK' &&
                        assignment.personalTaskId
                    ) {
                        const { data: progress } =
                            await amplifyClient.models.PersonalTaskProgress.get({
                                userId: assignment.userId,
                                personalTaskId: assignment.personalTaskId,
                            })

                        return {
                            ...assignment,
                            profile,
                            progress,
                        }
                    }

                    if (
                        assignment.sourceType === 'CHALLENGE_TASK' &&
                        assignment.sourceTaskCode &&
                        assignment.sourceTaskCountry
                    ) {
                        const { data: progress } =
                            await amplifyClient.models.UserTaskProgress.get({
                                userId: assignment.userId,
                                taskCode: assignment.sourceTaskCode,
                                taskCountry: assignment.sourceTaskCountry,
                                challengeId,
                            })

                        return {
                            ...assignment,
                            profile,
                            progress,
                        }
                    }

                    return {
                        ...assignment,
                        profile,
                        progress: null,
                    }
                }),
            )

            setAssignments(assignmentsWithProgress)
        } catch (error) {
            console.error('Failed to load group task:', error)
            toast.error(t('challenges:taskNotFound'))
        } finally {
            if (!silent) setLoading(false)
        }
    }

    useEffect(() => {
        loadData()
    }, [ownerId, challengeId, todoId, userId])

    const totalStepsByUser = useMemo(() => {
        const map: Record<string, number> = {}

        assignments.forEach((assignment) => {
            const progress = assignment.progress
            const completedSteps = progress?.completedSteps || 0
            map[assignment.userId] = completedSteps
        })

        return map
    }, [assignments])

    if (loading) {
        return (
            <div className="min-h-full bg-white">
                <Header
                    arrowPositon="left"
                    onArrowClick={() =>
                        (window.location.href = `/challenges/group/${ownerId}/${challengeId}`)
                    }
                    title={t('challenges:tasks')}
                />

                <div className="flex justify-center py-12">
                    <LoadingSpinner />
                </div>
            </div>
        )
    }

    if (!todo || !myAssignment) {
        return (
            <div className="min-h-full bg-white">
                <Header
                    arrowPositon="left"
                    onArrowClick={() =>
                        (window.location.href = `/challenges/group/${ownerId}/${challengeId}`)
                    }
                    title={t('challenges:tasks')}
                />

                <div className="p-6">
                    <Text>{t('challenges:taskNotFound')}</Text>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-full bg-white pb-20">
            <Header
                arrowPositon="left"
                onArrowClick={() =>
                    (window.location.href = `/challenges/group/${ownerId}/${challengeId}`)
                }
                title={todo.title || t('challenges:tasks')}
            />

            <div className="flex flex-col gap-6 p-4 md:p-12 items-center">
                {myAssignment.sourceType === 'CHALLENGE_TASK' &&
                    myAssignment.sourceTaskCode &&
                    myAssignment.sourceTaskCountry && (
                        <TaskCard
                            taskCode={myAssignment.sourceTaskCode}
                            taskCountry={myAssignment.sourceTaskCountry}
                            userId={userId}
                            challengeId={challengeId}
                            onTaskCompleteChange={() => loadData(true)}
                        />
                    )}

                {myAssignment.sourceType === 'PERSONAL_TASK' && personalTask && (
                    <PersonalTaskCard
                        personalTask={personalTask}
                        userId={userId}
                        country={userCountry}
                        onComplete={() => loadData(true)}
                    />
                )}

                <div className="rounded-2xl border bg-white p-4 shadow-5 w-full max-w-[480px]">
                    <Text variant="h4" className="text-black! mb-4">
                        {t('challenges:participantProgress')}
                    </Text>

                    <div className="flex flex-col gap-3">
                        {assignments.map((assignment) => {
                            const completed = assignment.progress?.completed
                            const completedSteps = totalStepsByUser[assignment.userId] || 0
                            const name =
                                assignment.profile?.name ||
                                (assignment.userId === ownerId
                                    ? t('profile:owner')
                                    : t('common:user'))

                            return (
                                <div
                                    key={`${assignment.todoId}-${assignment.userId}`}
                                    className="flex items-center justify-between rounded-xl bg-gray-50 px-3 py-2"
                                >
                                    <Text variant="small" className="text-black!">
                                        {name}
                                    </Text>

                                    <Text
                                        variant="small"
                                        className={completed ? 'text-secondary!' : 'text-gray-500'}
                                    >
                                        {completed
                                            ? t('common:completed')
                                            : `${completedSteps} ${t('challenges:stepsCompleted')}`}
                                    </Text>
                                </div>
                            )
                        })}
                    </div>
                </div>
            </div>
        </div>
    )
}