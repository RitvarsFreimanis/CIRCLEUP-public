import { Textarea } from '@/components/atoms/Textarea'
import { useForm } from '@tanstack/react-form'
import { MinusIcon, XIcon, MapPin } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from 'zod'

import PlusIcon from '@/assets/icons/plus.svg?react'
import { Button } from '@/components/atoms/Button'
import { Checkbox } from '@/components/atoms/Checkbox'
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/atoms/Collapsible'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { FilterChip } from '@/components/atoms/FilterChip'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'
import { useChallengeTasks } from '@/hooks/useChallengeTasks'
import { amplifyClient } from '@/utils/amplifyClient'
import { FieldInfo } from '@/utils/utils'

import type { Schema } from 'amplify/data/resource'

type ParticipantWithProfile = Schema['ChallengeParticipant']['type'] & {
    profile?: Schema['UserProfile']['type'] | null
}

type GroupLocation = {
    type: 'MAP_POINT' | 'ONLINE'
    stakeholderId?: string | null
    lat?: number | null
    lon?: number | null
} | null

interface NewGroupTaskFormProps {
    open: boolean
    onClose: () => void
    ownerId: string
    challengeId: string
    currentUserId: string
    participants: Array<ParticipantWithProfile>
    ownerCountry: string
    location: GroupLocation
    onPickLocation: () => void
    onClearLocation: () => void
    onCreated: () => void | Promise<void>
}

export function NewGroupTaskForm({
    open,
    onClose,
    ownerId,
    challengeId,
    currentUserId,
    participants,
    ownerCountry,
    location,
    onPickLocation,
    onClearLocation,
    onCreated,
}: NewGroupTaskFormProps) {
    const { t } = useTranslation(['challenges', 'validation', 'common', 'experience', 'resources'])
    const [lcaDescription, setLcaDescription] = useState('')
    const [isCreating, setIsCreating] = useState(false)

    const participantIds = [
        ownerId,
        ...participants.map((participant) => participant.participantId),
    ]

    const { data: challengeTasksData, isLoading: challengeTasksLoading } =
        useChallengeTasks({
            userId: currentUserId,
            challengeId,
        })

    const challengeTasks = challengeTasksData?.tasks || []

    const taskSchema = z.object({
        name: z.string().min(3, t('validation:taskNameTooShort')),
        steps: z
            .array(
                z
                    .object({
                        description: z
                            .string()
                            .min(3, t('validation:taskNeedsDescription')),
                        type: z.enum([
                            'check',
                            'image_upload',
                            'text_input',
                            'options',
                            'text_and_image',
                        ]),
                        options: z.array(z.string()),
                    })
                    .superRefine((step, ctx) => {
                        if (step.type === 'options') {
                            if (step.options.length < 2) {
                                ctx.addIssue({
                                    code: z.ZodIssueCode.custom,
                                    message: t('validation:multiCheckboxMinOptions'),
                                    path: ['options'],
                                })
                            }

                            step.options.forEach((option, index) => {
                                if (option.length < 3) {
                                    ctx.addIssue({
                                        code: z.ZodIssueCode.custom,
                                        message: t('validation:optionTextTooShort'),
                                        path: ['options', index],
                                    })
                                }
                            })
                        }
                    }),
            )
            .min(1, t('validation:taskNeedsSteps')),
    })

    const form = useForm({
        defaultValues: {
            name: '',
            steps: [{ description: '', type: 'check', options: [] }],
        } as z.infer<typeof taskSchema>,
        validators: {
            onChange: taskSchema,
            onSubmit: taskSchema,
        },
        onSubmit: async ({ value }) => {
            setIsCreating(true)

            try {
                const transformedSteps = value.steps.map((step) => ({
                    description: step.description,
                    submission: {
                        type: step.type,
                        buttonText: t('common:submit'),
                        ...(step.type === 'text_input' && {
                            placeholder: t('challenges:enterTaskName'),
                        }),
                        ...(step.type === 'text_and_image' && {
                            placeholder: t('challenges:enterTaskName'),
                        }),
                        ...(step.type === 'options' && {
                            options: step.options.map((opt) => ({
                                checkboxText: opt,
                                value: opt,
                            })),
                        }),
                    },
                }))

                const { data: todo, errors: todoErrors } =
                    await amplifyClient.models.ChallengeGroupTodo.create({
                        ownerId,
                        challengeId,
                        title: value.name,
                        sourceType: 'CUSTOM_GROUP_TASK',
                        createdById: currentUserId,
                        locationType: location?.type || null,
                        stakeholderId: location?.stakeholderId || null,
                        lat: location?.lat || null,
                        lon: location?.lon || null,
                        createdAt: new Date().toISOString(),
                    })

                if (todoErrors?.length || !todo) {
                    toast.error(t('challenges:failedCreateTodo'))
                    return
                }

                await Promise.all(
                    participantIds.map(async (participantId) => {
                        const { data: personalTask, errors: taskErrors } =
                            await amplifyClient.models.PersonalTask.create({
                                ownerId: participantId,
                                taskName: value.name,
            lcaDescription: lcaDescription.trim() || null,
                                steps: JSON.stringify(transformedSteps),
                                createdAt: new Date().toISOString(),
                            })

                        if (taskErrors?.length || !personalTask) {
                            throw new Error('Failed to create personal task')
                        }

                        await amplifyClient.models.PersonalTaskProgress.create({
                            userId: participantId,
                            personalTaskId: personalTask.id,
                            completedSteps: 0,
                            completed: false,
                        })

                        await amplifyClient.models.ChallengeGroupTodoAssignment.create({
                            todoId: todo.id,
                            userId: participantId,
                            sourceType: 'PERSONAL_TASK',
                            personalTaskId: personalTask.id,
                            createdAt: new Date().toISOString(),
                        })
                    }),
                )

                toast.success(t('challenges:taskCreatedSuccess'))
                form.reset(); setLcaDescription('')
                onClearLocation()
                await onCreated()
            } catch (error) {
                console.error('Failed to create group task:', error)
                toast.error(t('challenges:taskCreationError'))
            } finally {
                setIsCreating(false)
            }
        },
    })

    const stepTypes = [
        { title: t('challenges:check'), value: 'check' },
        { title: t('challenges:multiCheckbox'), value: 'options' },
        { title: t('challenges:textField'), value: 'text_input' },
        { title: t('challenges:uploadPhoto'), value: 'image_upload' },
        { title: t('challenges:textAndPhoto'), value: 'text_and_image' },
    ] as const

    const shareChallengeTask = async (task: any) => {
        setIsCreating(true)

        try {
            const taskName = task.contentTask?.taskName || '-'
            const taskCode = task.taskCode
            const taskCountry = task.taskCountry || ownerCountry
            const rawSteps = task.contentTask?.steps || []

            const steps =
                typeof rawSteps === 'string'
                    ? JSON.parse(rawSteps)
                    : rawSteps

            const { data: todo, errors: todoErrors } =
                await amplifyClient.models.ChallengeGroupTodo.create({
                    ownerId,
                    challengeId,
                    title: taskName,
                    sourceType: 'CHALLENGE_TASK',
                    sourceTaskCode: taskCode,
                    sourceTaskCountry: taskCountry,
                    createdById: currentUserId,
                    locationType: location?.type || null,
                    stakeholderId: location?.stakeholderId || null,
                    lat: location?.lat || null,
                    lon: location?.lon || null,
                    createdAt: new Date().toISOString(),
                })

            if (todoErrors?.length || !todo) {
                toast.error(t('challenges:failedCreateTodo'))
                return
            }

            await amplifyClient.models.ChallengeGroupTodoAssignment.create({
                todoId: todo.id,
                userId: ownerId,
                sourceType: 'CHALLENGE_TASK',
                sourceTaskCode: taskCode,
                sourceTaskCountry: taskCountry,
                createdAt: new Date().toISOString(),
            })

            const memberIds = participants.map((participant) => participant.participantId)

            await Promise.all(
                memberIds.map(async (participantId) => {
                    const { data: personalTask, errors: taskErrors } =
                        await amplifyClient.models.PersonalTask.create({
                            ownerId: participantId,
                            taskName,
                            taskCode,
                            steps: JSON.stringify(steps),
                            createdAt: new Date().toISOString(),
                        })

                    if (taskErrors?.length || !personalTask) {
                        throw new Error('Failed to copy challenge task')
                    }

                    await amplifyClient.models.PersonalTaskProgress.create({
                        userId: participantId,
                        personalTaskId: personalTask.id,
                        completedSteps: 0,
                        completed: false,
                    })

                    await amplifyClient.models.ChallengeGroupTodoAssignment.create({
                        todoId: todo.id,
                        userId: participantId,
                        sourceType: 'PERSONAL_TASK',
                        personalTaskId: personalTask.id,
                        createdAt: new Date().toISOString(),
                    })
                }),
            )

            toast.success(t('challenges:taskCreatedSuccess'))
            onClearLocation()
            await onCreated()
        } catch (error) {
            console.error('Failed to share challenge task:', error)
            toast.error(t('challenges:taskCreationError'))
        } finally {
            setIsCreating(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
            <DialogContent className="max-h-[90vh] overflow-y-auto">
                <DialogTitle className="flex justify-center">
                    {t('challenges:createTask')}
                </DialogTitle>

                <div className="mb-5 flex flex-wrap gap-2">
                    <Button
                        type="button"
                        variant={location ? 'primary' : 'secondary'}
                        onClick={onPickLocation}
                        className="w-fit"
                    >
                        <MapPin className="size-4" />
                        {location
                            ? t('challenges:locationAdded')
                            : t('challenges:addLocation')}
                    </Button>

                    {location && (
                        <Button type="button" variant="secondary" onClick={onClearLocation}>
                            {t('common:clear')}
                        </Button>
                    )}
                </div>

                <Collapsible defaultOpen>
                    <CollapsibleTrigger>
                        <Text variant="h4" mobileVariant="h3" className="text-black!">
                            {t('challenges:createYourOwn')}
                        </Text>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault()
                                form.handleSubmit()
                            }}
                        >
                            <details className="space-y-2 rounded-xl border p-3">
          <summary className="cursor-pointer text-sm font-medium">{t('experience:taskLca.instructionsLabel')}</summary>
          <Textarea aria-label={t('experience:taskLca.instructionsLabel')} rows={4} value={lcaDescription} onChange={event => setLcaDescription(event.target.value)} />
        </details>
        <form.Field
                                name="name"
                                children={(field) => (
                                    <div className="mb-7 flex flex-col gap-4">
                                        <Text variant="ui-label" className="text-black!">
                                            {t('challenges:taskName')}
                                        </Text>

                                        <Input
                                            id={field.name}
                                            placeholder={t('challenges:enterTaskName')}
                                            value={field.state.value}
                                            onBlur={field.handleBlur}
                                            onChange={(e) => field.handleChange(e.target.value)}
                                            className={
                                                field.state.meta.errors.length > 0
                                                    ? 'border-destructive'
                                                    : ''
                                            }
                                            disabled={isCreating}
                                        />

                                        <FieldInfo field={field} />
                                    </div>
                                )}
                            />

                            <form.Field
                                name="steps"
                                children={(field) => (
                                    <>
                                        {field.state.value.map((step, index) => (
                                            <div
                                                key={index}
                                                className="relative px-4 py-7 rounded-[10px] bg-super-light-grey my-8"
                                            >
                                                {field.state.value.length > 1 && (
                                                    <button
                                                        type="button"
                                                        className="absolute top-4 right-4 cursor-pointer"
                                                        onClick={() => {
                                                            const newArray = [...field.state.value]
                                                            newArray.splice(index, 1)
                                                            field.handleChange(newArray)
                                                        }}
                                                    >
                                                        <MinusIcon />
                                                    </button>
                                                )}

                                                <form.Field
                                                    name={`steps[${index}].description`}
                                                    children={(descField) => (
                                                        <div className="mb-7 flex flex-col gap-4">
                                                            <Text
                                                                variant="ui-label"
                                                                className="text-black!"
                                                                as="div"
                                                            >
                                                                {t('challenges:stepName')}
                                                            </Text>

                                                            <Input
                                                                id={descField.name}
                                                                placeholder={t('challenges:enterStepName')}
                                                                value={step.description}
                                                                onBlur={descField.handleBlur}
                                                                onChange={(e) => {
                                                                    const newSteps = [...field.state.value]
                                                                    newSteps[index] = {
                                                                        ...step,
                                                                        description: e.target.value,
                                                                    }
                                                                    field.handleChange(newSteps)
                                                                }}
                                                                className={
                                                                    descField.state.meta.errors.length > 0
                                                                        ? 'border-destructive'
                                                                        : ''
                                                                }
                                                                disabled={isCreating}
                                                            />

                                                            <FieldInfo field={descField} />
                                                        </div>
                                                    )}
                                                />

                                                <div className="mt-8">
                                                    <Text variant="ui-label" className="text-black!">
                                                        {t('challenges:type')}
                                                    </Text>

                                                    <div className="flex gap-3 mt-4 flex-wrap">
                                                        {stepTypes.map((stepType) => (
                                                            <FilterChip
                                                                key={stepType.value}
                                                                label={stepType.title}
                                                                selected={stepType.value === step.type}
                                                                onClick={() => {
                                                                    const newSteps = [...field.state.value]
                                                                    newSteps[index] = {
                                                                        ...step,
                                                                        type: stepType.value,
                                                                    }
                                                                    field.handleChange(newSteps)
                                                                }}
                                                            />
                                                        ))}
                                                    </div>
                                                </div>

                                                {step.type === 'options' && (
                                                    <>
                                                        <div className="bg-border h-px px-4 w-full my-8" />

                                                        {step.options.map((opt, optIndex) => (
                                                            <form.Field
                                                                key={optIndex}
                                                                name={`steps[${index}].options[${optIndex}]`}
                                                                children={(optField) => (
                                                                    <div className="my-4">
                                                                        <div className="flex justify-between">
                                                                            <Text variant="small">
                                                                                {t('challenges:option')} {optIndex + 1}
                                                                            </Text>

                                                                            <button
                                                                                type="button"
                                                                                className="rounded-full bg-border size-5 flex justify-center items-center cursor-pointer"
                                                                                onClick={() => {
                                                                                    const newSteps = [...field.state.value]
                                                                                    const newOptions = [...step.options]
                                                                                    newOptions.splice(optIndex, 1)
                                                                                    newSteps[index] = {
                                                                                        ...step,
                                                                                        options: newOptions,
                                                                                    }
                                                                                    field.handleChange(newSteps)
                                                                                }}
                                                                            >
                                                                                <XIcon className="size-3" />
                                                                            </button>
                                                                        </div>

                                                                        <div
                                                                            className={`flex gap-2 p-4 items-center bg-white rounded-[10px] mt-3 ${optField.state.meta.errors.length > 0
                                                                                ? 'border border-destructive'
                                                                                : ''
                                                                                }`}
                                                                        >
                                                                            <Checkbox className="opacity-100" disabled />

                                                                            <input
                                                                                className="w-full p-0.5"
                                                                                placeholder={t(
                                                                                    'challenges:enterCheckboxText',
                                                                                )}
                                                                                value={opt}
                                                                                onBlur={optField.handleBlur}
                                                                                onChange={(e) => {
                                                                                    const newSteps = [...field.state.value]
                                                                                    const newOptions = [...step.options]
                                                                                    newOptions[optIndex] = e.target.value
                                                                                    newSteps[index] = {
                                                                                        ...step,
                                                                                        options: newOptions,
                                                                                    }
                                                                                    field.handleChange(newSteps)
                                                                                }}
                                                                            />
                                                                        </div>

                                                                        <div className="mt-4">
                                                                            <FieldInfo field={optField} />
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            />
                                                        ))}

                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            className="rounded-full border-border w-fit text-black mt-4"
                                                            onClick={() => {
                                                                const newSteps = [...field.state.value]
                                                                newSteps[index] = {
                                                                    ...step,
                                                                    options: [...step.options, ''],
                                                                }
                                                                field.handleChange(newSteps)
                                                            }}
                                                        >
                                                            <PlusIcon />
                                                            {t('challenges:addCheckbox')}
                                                        </Button>
                                                    </>
                                                )}
                                            </div>
                                        ))}

                                        <div className="flex justify-center">
                                            <Button
                                                type="button"
                                                onClick={() => {
                                                    field.handleChange([
                                                        ...field.state.value,
                                                        { description: '', type: 'check', options: [] },
                                                    ])
                                                }}
                                                variant="secondary"
                                                className="rounded-full border-border w-fit text-black"
                                            >
                                                <PlusIcon />
                                                {t('challenges:addStep', { n: field.state.value.length + 1 })}
                                            </Button>
                                        </div>

                                        <FieldInfo field={field} />
                                    </>
                                )}
                            />

                            <Button
                                className="mt-6 flex justify-center items-center gap-2"
                                type="submit"
                                disabled={!form.state.canSubmit || isCreating}
                            >
                                {isCreating ? t('common:loading') : t('common:submit')}
                            </Button>
                        </form>
                    </CollapsibleContent>
                </Collapsible>

                <div className="bg-border h-px w-full my-8" />

                <Collapsible>
                    <CollapsibleTrigger>
                        <Text variant="h4" mobileVariant="h3" className="text-black!">
                            {t('challenges:chooseFromChallengeTasks')}
                        </Text>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div className="flex flex-col gap-3 mt-4">
                            {challengeTasksLoading && (
                                <Text variant="small">{t('common:loading')}</Text>
                            )}

                            {!challengeTasksLoading && challengeTasks.length === 0 && (
                                <Text variant="small" className="text-gray-500">
                                    {t('profile:noChallengeTasks')}
                                </Text>
                            )}



                            {challengeTasks.map((task: any) => (
                                <button
                                    key={`${task.taskCode}-${task.taskCountry}`}
                                    type="button"
                                    disabled={isCreating}
                                    onClick={() => shareChallengeTask(task)}
                                    className="flex items-center justify-between rounded-md bg-[#E3E3E333] px-4 py-3 text-left"
                                >
                                    <Text variant="ui-label" className="text-black!">
                                        {task.contentTask?.taskName || '-'}
                                    </Text>

                                    <PlusIcon />
                                </button>
                            ))}
                        </div>
                    </CollapsibleContent>
                </Collapsible>
            </DialogContent>
        </Dialog>
    )
}