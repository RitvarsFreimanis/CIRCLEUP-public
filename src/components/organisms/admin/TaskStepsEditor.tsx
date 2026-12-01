import {
  CheckSquare,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Image as ImageIcon,
  ListChecks,
  Plus,
  Trash2,
  Type,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ArticleEditor } from './ArticleEditor'
import type { JSONContent } from '@tiptap/react'
import type {
  ContentTaskStep,
  ContentTaskStepSubmission,
} from '@/types/content'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { cn } from '@/lib/utils'

interface TaskStepsEditorProps {
  steps: Array<ContentTaskStep>
  onChange: (steps: Array<ContentTaskStep>) => void
  contentStorageKey: string
}

const SUBMISSION_TYPES = [
  { value: 'check', label: 'Checkbox', icon: CheckSquare },
  { value: 'image_upload', label: 'Image Upload', icon: ImageIcon },
  { value: 'text_input', label: 'Text Input', icon: Type },
  { value: 'options', label: 'Multiple Options', icon: ListChecks },
  { value: 'text_and_image', label: 'Text & Image', icon: Type },
] as const

export function TaskStepsEditor({
  steps,
  onChange,
  contentStorageKey,
}: TaskStepsEditorProps) {
  const { t } = useTranslation('admin')
  const addStep = () => {
    const newStep: ContentTaskStep = {
      description: {
        type: 'doc',
        content: [{ type: 'paragraph' }],
      },
      submission: {
        type: 'check',
        buttonText: 'Complete',
      },
    }
    onChange([...(steps || []), newStep])
  }

  const removeStep = (index: number) => {
    const newSteps = [...(steps || [])]
    newSteps.splice(index, 1)
    onChange(newSteps)
  }

  const moveStep = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return
    if (direction === 'down' && index === (steps?.length || 0) - 1) return

    const newSteps = [...(steps || [])]
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    const temp = newSteps[index]
    newSteps[index] = newSteps[targetIndex]
    newSteps[targetIndex] = temp
    onChange(newSteps)
  }

  const updateStep = (index: number, updates: Partial<ContentTaskStep>) => {
    const newSteps = [...(steps || [])]
    newSteps[index] = { ...newSteps[index], ...updates }
    onChange(newSteps)
  }

  const updateSubmission = (
    index: number,
    updates: Partial<ContentTaskStepSubmission>,
  ) => {
    const newSteps = [...(steps || [])]
    newSteps[index] = {
      ...newSteps[index],
      submission: { ...newSteps[index].submission, ...updates },
    }
    onChange(newSteps)
  }

  return (
    <div className="space-y-6">
      {(steps || []).map((step, index) => (
        <div
          key={index}
          className="p-4 border rounded-lg bg-white shadow-sm flex gap-4 transition-all"
        >
          {/* Controls */}
          <div className="flex flex-col gap-1 items-center justify-start py-1 text-gray-400">
            <GripVertical className="w-5 h-5 mb-2" />
            <button
              onClick={() => moveStep(index, 'up')}
              className="hover:text-blue-500 disabled:opacity-30"
              disabled={index === 0}
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              onClick={() => moveStep(index, 'down')}
              className="hover:text-blue-500 disabled:opacity-30"
              disabled={index === (steps?.length || 0) - 1}
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 space-y-4">
            <div className="flex justify-between items-center bg-gray-50 p-2 rounded text-xs font-semibold uppercase text-gray-500">
              <span>Step {index + 1}</span>
              <Button
                variant="tertriary"
                onClick={() => removeStep(index)}
                className="h-6 w-6 p-0 text-gray-400 hover:text-red-500"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                Description
              </label>
              <ArticleEditor
                content={
                  typeof step.description === 'string'
                    ? {
                        type: 'doc',
                        content: [
                          {
                            type: 'paragraph',
                            content: step.description
                              ? [{ type: 'text', text: step.description }]
                              : undefined,
                          },
                        ],
                      }
                    : step.description
                }
                onChange={(content) =>
                  updateStep(index, { description: content })
                }
                contentStorageKey={contentStorageKey}
              />
            </div>

            <div className="space-y-4 border-t pt-4">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                Submission Config
              </label>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] text-gray-400 uppercase">
                    Type
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {SUBMISSION_TYPES.map((type) => {
                      const Icon = type.icon
                      const isActive = step.submission.type === type.value
                      return (
                        <button
                          key={type.value}
                          onClick={() =>
                            updateSubmission(index, { type: type.value })
                          }
                          className={cn(
                            'flex items-center gap-1.5 px-2 py-1.5 rounded-md border text-xs font-medium transition-colors',
                            isActive
                              ? 'bg-blue-50 border-blue-200 text-blue-700 shadow-sm'
                              : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50',
                          )}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {type.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-gray-400 uppercase">
                    Button Text
                  </label>
                  <Input
                    value={step.submission.buttonText}
                    onChange={(e) =>
                      updateSubmission(index, { buttonText: e.target.value })
                    }
                    placeholder={t('buttonTextPlaceholder')}
                  />
                </div>
              </div>

              {(step.submission.type === 'text_input' ||
                step.submission.type === 'text_and_image') && (
                <div className="space-y-1">
                  <label className="text-[10px] text-gray-400 uppercase">
                    Placeholder
                  </label>
                  <Input
                    value={step.submission.placeholder || ''}
                    onChange={(e) =>
                      updateSubmission(index, { placeholder: e.target.value })
                    }
                    placeholder={t('placeholderExample')}
                  />
                </div>
              )}

              {step.submission.type === 'options' && (
                <div className="space-y-2">
                  <label className="text-[10px] text-gray-400 uppercase">
                    Options
                  </label>
                  <div className="space-y-2 pl-2 border-l-2 border-gray-100">
                    {(step.submission.options || []).map((opt, optIndex) => (
                      <div key={optIndex} className="flex gap-2">
                        <Input
                          value={opt.checkboxText}
                          onChange={(e) => {
                            const newOpts = [...(step.submission.options || [])]
                            newOpts[optIndex] = {
                              ...newOpts[optIndex],
                              checkboxText: e.target.value,
                            }
                            updateSubmission(index, { options: newOpts })
                          }}
                          placeholder={t('optionText')}
                          className="h-8 text-sm"
                        />
                        <Button
                          variant="tertriary"
                          onClick={() => {
                            const newOpts = [...(step.submission.options || [])]
                            newOpts.splice(optIndex, 1)
                            updateSubmission(index, { options: newOpts })
                          }}
                          className="h-8 w-8 p-0 text-gray-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      variant="tertriary"
                      onClick={() => {
                        const newOpts = [
                          ...(step.submission.options || []),
                          { checkboxText: '', value: '' },
                        ]
                        updateSubmission(index, { options: newOpts })
                      }}
                      className="text-xs text-blue-500 h-8 justify-start px-0"
                    >
                      <Plus className="w-3 h-3 mr-1" /> Add Option
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ))}

      <Button
        variant="outline"
        onClick={addStep}
        className="w-full border-dashed py-8 text-gray-500 hover:bg-gray-50 flex flex-col gap-2 h-auto"
      >
        <Plus className="w-5 h-5" />
        <span>Add Task Step</span>
      </Button>
    </div>
  )
}
