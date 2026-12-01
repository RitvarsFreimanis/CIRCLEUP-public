import { Textarea } from '@/components/atoms/Textarea'
import { useForm } from '@tanstack/react-form'
import { useMatches } from '@tanstack/react-router'
import { MinusIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'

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
import { amplifyClient } from '@/utils/amplifyClient'
import { FieldInfo } from '@/utils/utils'

interface NewTaskFormProps {
  dialogOpen: boolean
  setDialogOpen: (newState: boolean) => void
}

export function NewTaskForm({ dialogOpen, setDialogOpen }: NewTaskFormProps) {
  const { t } = useTranslation(['challenges', 'validation', 'common', 'experience'])
  const matches = useMatches()
  const context = matches[0].context
  const [isCreating, setIsCreating] = useState(false)
  const [lcaDescription, setLcaDescription] = useState('')

  const taskSchema = z.object({
    name: z.string().min(3, t('validation:taskNameTooShort')),
    duration: z.number().min(1, t('validation:taskNeedsDuration')),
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
      duration: 3,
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

        const { data: personalTask, errors: taskErrors } =
          await amplifyClient.models.PersonalTask.create({
            ownerId: context.userId,
            taskName: value.name,
            lcaDescription: lcaDescription.trim() || null,
            steps: JSON.stringify(transformedSteps),
            createdAt: new Date().toISOString(),
          })

        if (taskErrors || !personalTask) {
          toast.error(t('challenges:taskCreationError'))
          return
        }

        const { errors: progressErrors } =
          await amplifyClient.models.PersonalTaskProgress.create({
            userId: context.userId,
            personalTaskId: personalTask.id,
            completed: false,
          })

        if (progressErrors) {
          toast.error(t('challenges:failedInitTask'))
          return
        }

        toast.success(t('challenges:taskCreatedSuccess'))
        setDialogOpen(false)
        form.reset(); setLcaDescription('')
        window.location.reload()
      } catch (error) {
        toast.error(t('challenges:taskCreationError'))
      } finally {
        setIsCreating(false)
      }
    },
  })

  const isLoading = form.state.isSubmitting || isCreating

  const stepTypes = [
    { title: t('challenges:check'), value: 'check' },
    { title: t('challenges:multiCheckbox'), value: 'options' },
    { title: t('challenges:textField'), value: 'text_input' },
    { title: t('challenges:uploadPhoto'), value: 'image_upload' },
    { title: t('challenges:textAndPhoto'), value: 'text_and_image' },
  ] as const

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogContent>
        <DialogTitle className="flex justify-center">
          {t('challenges:createTask')}
        </DialogTitle>
        <Collapsible>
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
                      disabled={isLoading}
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
                          <div
                            className="absolute top-4 right-4 cursor-pointer"
                            onClick={() => {
                              const newArray = [...field.state.value]

                              newArray.splice(index, 1)

                              field.handleChange(newArray)
                            }}
                          >
                            <MinusIcon />
                          </div>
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
                                disabled={isLoading}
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
                            {stepTypes.map((t) => (
                              <FilterChip
                                key={t.title}
                                label={t.title}
                                selected={t.value === step.type}
                                onClick={() => {
                                  const newSteps = [...field.state.value]
                                  newSteps[index] = {
                                    ...step,
                                    type: t.value,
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

                            <form.Field
                              name={`steps[${index}].options`}
                              children={(optionsField) => (
                                <>
                                  <Text
                                    variant="ui-label"
                                    className="text-black!"
                                    as="div"
                                  >
                                    {
                                      stepTypes.find(
                                        (s) => s.value == step.type,
                                      )?.title
                                    }
                                  </Text>

                                  {step.options.map((opt, optIndex) => (
                                    <form.Field
                                      key={optIndex}
                                      name={`steps[${index}].options[${optIndex}]`}
                                      children={(optField) => (
                                        <div className="my-4">
                                          <div className="flex justify-between">
                                            <Text variant="small">
                                              {t('challenges:option')}{' '}
                                              {optIndex + 1}
                                            </Text>
                                            <button
                                              type="button"
                                              className="rounded-full bg-border size-5 flex justify-center items-center cursor-pointer"
                                              onClick={() => {
                                                const newSteps = [
                                                  ...field.state.value,
                                                ]
                                                const newOptions = [
                                                  ...step.options,
                                                ]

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
                                            className={`flex gap-2 p-4 items-center bg-white rounded-[10px] mt-3 ${optField.state.meta.errors.length > 0 ? 'border border-destructive' : ''}`}
                                          >
                                            <Checkbox
                                              className="opacity-100"
                                              disabled
                                            />
                                            <input
                                              className="w-full p-0.5"
                                              placeholder={t(
                                                'challenges:enterCheckboxText',
                                              )}
                                              value={opt}
                                              onBlur={optField.handleBlur}
                                              onChange={(e) => {
                                                const newSteps = [
                                                  ...field.state.value,
                                                ]
                                                const newOptions = [
                                                  ...step.options,
                                                ]

                                                newOptions[optIndex] =
                                                  e.target.value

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

                                  {step.options.length < 2 && (
                                    <Text
                                      variant="secondary-small"
                                      className="text-destructive! mt-2"
                                      as="div"
                                    >
                                      {t('validation:multiCheckboxMinOptions')}
                                    </Text>
                                  )}
                                </>
                              )}
                            />
                          </>
                        )}
                      </div>
                    ))}

                    <div className="flex justify-center">
                      <Button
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
                        {t('challenges:addStep')} {field.state.value.length + 1}
                      </Button>
                    </div>

                    <FieldInfo field={field} />
                  </>
                )}
              />

              <div className="bg-border h-px px-4 w-full my-8" />

              <form.Subscribe
                selector={(state) => [state.canSubmit, state.isSubmitting]}
                children={([canSubmit]) => (
                  <Button
                    className="mt-6 flex justify-center items-center gap-2"
                    type="submit"
                    disabled={!canSubmit || isLoading}
                  >
                    {isLoading ? t('common:loading') : t('common:submit')}
                  </Button>
                )}
              />
            </form>
          </CollapsibleContent>
        </Collapsible>
      </DialogContent>
    </Dialog>
  )
}
