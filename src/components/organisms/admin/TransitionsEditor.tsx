import { Plus, Trash2 } from 'lucide-react'

import type { NodeTransitions } from '@/types/challenge'

import { Button } from '@/components/atoms/Button'
import { Checkbox } from '@/components/atoms/Checkbox'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/Select.tsx'
import {
  createNewTransition,
  getDisabledReason,
} from '@/utils/transitionHelpers'
import { useChallengeHabits } from '@/hooks/useChallengeProgress'

interface TransitionsEditorProps {
  transitions: NodeTransitions
  nodeType?: string
  allNodes?: Array<any>
  challengeId?: string
  onChange: (transitions: NodeTransitions) => void
}

export function TransitionsEditor({
  transitions,
  nodeType,
  allNodes = [],
  challengeId,
  onChange,
}: TransitionsEditorProps) {
  const hasAlwaysTransition = transitions.some(
    (t) => t.condition.type === 'always',
  )

  const { data: challengeHabits } = useChallengeHabits(challengeId || '', {
    enabled: nodeType === 'habit_selection',
  })

  const addTransition = () => {
    const newTransition = createNewTransition('', nodeType)
    if (hasAlwaysTransition) {
      newTransition.condition.type = nodeType !== 'task' ? 'equal' : 'never'
    }
    onChange([...transitions, newTransition])
  }

  const removeTransition = (index: number) => {
    const newTransitions = [...transitions]
    newTransitions.splice(index, 1)
    onChange(newTransitions)
  }

  const updateTransition = (index: number, field: string, value: any) => {
    const newTransitions = [...transitions]
    const transition = { ...newTransitions[index] }

    if (field === 'targetNodeId') {
      transition.targetNodeId = value
    } else if (field === 'label') {
      transition.label = value
    } else if (field.startsWith('condition.')) {
      const conditionField = field.split('.')[1]
      transition.condition = {
        ...transition.condition,
        [conditionField]: value,
      }
    } else if (field === 'setStage') {
      transition.setStage = value ? parseInt(value) : undefined
    } else if (
      field === 'allowBackNavigation' &&
      nodeType !== 'dashboard' &&
      nodeType !== 'diagnostic_quiz'
    ) {
      transition.allowBackNavigation = value
    } else if (nodeType !== 'dashboard' && nodeType !== 'diagnostic_quiz') {
      transition.allowBackNavigation = false
    }

    newTransitions[index] = transition
    onChange(newTransitions)
  }

  const renderEqualConditionFields = (transition: any, index: number) => {
    if (nodeType === 'habit_selection') {
      const selectedHabit = challengeHabits?.find(
        (h) => h.habitId === transition.condition.keyValue,
      )
      return (
        <div>
          <label className="text-[10px] font-medium text-gray-400">
            Habit <span className="text-red-500">*</span>
          </label>
          <Select
            value={transition.condition.keyValue || ''}
            onValueChange={(val) =>
              updateTransition(index, 'condition.keyValue', val)
            }
          >
            <SelectTrigger className="h-7 text-xs">
              <SelectValue placeholder="Select a habit...">
                {selectedHabit ? selectedHabit.habitTitle : undefined}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {challengeHabits?.map((habit) => (
                <SelectItem key={habit.habitId} value={habit.habitId}>
                  {habit.habitTitle}
                </SelectItem>
              ))}
              {!challengeHabits?.length && (
                <SelectItem value="" disabled>
                  No habits configured for this challenge
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
      )
    }

    if (nodeType === 'diagnostic_quiz') {
      return (
        <div>
          <label className="text-[10px] font-medium text-gray-400">
            Answer Value <span className="text-red-500">*</span>
          </label>
          <Input
            value={transition.condition.keyValue || ''}
            onChange={(e) =>
              updateTransition(index, 'condition.keyValue', e.target.value)
            }
            className="h-7 text-xs"
            placeholder="Match answer value from content"
          />
        </div>
      )
    }

    return (
      <div>
        <label className="text-[10px] font-medium text-gray-400">
          Button Label <span className="text-red-500">*</span>
        </label>
        <Input
          value={transition.label || ''}
          onChange={(e) => updateTransition(index, 'label', e.target.value)}
          className="h-7 text-xs"
          placeholder="e.g. Yes, I agree"
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {transitions.map((transition, index) => (
        <div
          key={index}
          className="p-3 border rounded-md bg-white space-y-3 relative group"
        >
          <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="outline"
              onClick={() => removeTransition(index)}
              className="h-8 w-8 p-0"
              title="Remove transition"
            >
              <Trash2 className="w-4 h-4 text-red-500" />
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-medium text-gray-500">
                Condition Type
              </label>
              <Select
                value={transition.condition.type}
                onValueChange={(val) =>
                  updateTransition(index, 'condition.type', val)
                }
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    value="always"
                    disabled={
                      transition.condition.type !== 'always' &&
                      hasAlwaysTransition
                    }
                  >
                    Always
                  </SelectItem>
                  {nodeType != 'task' && (
                    <SelectItem value="equal">Equal</SelectItem>
                  )}
                  <SelectItem value="never">Never</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500">
                Target Node ID
              </label>
              <Input
                value={transition.targetNodeId}
                onChange={(e) =>
                  updateTransition(index, 'targetNodeId', e.target.value)
                }
                className="h-8 text-xs"
                placeholder="Target ID"
              />
            </div>
          </div>

          {transition.condition.type === 'equal' && (
            <div className="space-y-2">
              {renderEqualConditionFields(transition, index)}
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-gray-500">
              Set Stage
            </label>
            <Input
              type="number"
              value={transition.setStage || ''}
              onChange={(e) =>
                updateTransition(index, 'setStage', e.target.value)
              }
              className="h-8 text-xs"
              placeholder="e.g. 1"
            />
            <Text variant="small" className="text-gray-400 mt-1">
              Set the stage number when this transition is taken
            </Text>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Checkbox
                id={`allowBack-${index}`}
                checked={transition.allowBackNavigation || false}
                disabled={!!getDisabledReason(transition, allNodes, nodeType)}
                onCheckedChange={(checked) =>
                  updateTransition(index, 'allowBackNavigation', checked)
                }
              />
              <label
                htmlFor={`allowBack-${index}`}
                className="text-xs font-medium cursor-pointer"
              >
                Allow back navigation to this node
              </label>
            </div>
            {getDisabledReason(transition, allNodes, nodeType) && (
              <Text variant="small" className="text-amber-600 ml-6">
                {getDisabledReason(transition, allNodes, nodeType)}
              </Text>
            )}
          </div>
        </div>
      ))}

      <Button
        variant="outline"
        onClick={addTransition}
        className="w-full text-xs border-dashed"
      >
        <Plus className="w-3 h-3 mr-1" /> Add Transition
      </Button>
    </div>
  )
}
