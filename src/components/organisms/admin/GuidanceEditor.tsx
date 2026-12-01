import { Plus, Trash2 } from 'lucide-react'
import type { GuidanceOption, GuidanceSection } from '@/types/content'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { Textarea } from '@/components/atoms/Textarea'

interface GuidanceEditorProps {
  guidance: GuidanceSection | null
  position: 'start' | 'end'
  onGuidanceChange: (guidance: GuidanceSection | null) => void
  onPositionChange: (position: 'start' | 'end') => void
}

export function GuidanceEditor({
  guidance,
  position,
  onGuidanceChange,
  onPositionChange,
}: GuidanceEditorProps) {
  const addOption = () => {
    if (!guidance) return
    const newOption: GuidanceOption = {
      type: 'continue',
      buttonText: '',
    }
    onGuidanceChange({
      ...guidance,
      h1: guidance.h1 || '',
      p: guidance.p || '',
      options: [...guidance.options, newOption],
    })
  }

  const removeOption = (index: number) => {
    if (!guidance) return
    const newOptions = [...guidance.options]
    newOptions.splice(index, 1)

    if (newOptions.length === 0) {
      onGuidanceChange(null)
    } else {
      onGuidanceChange({ ...guidance, options: newOptions })
    }
  }

  const updateOption = (index: number, updates: Partial<GuidanceOption>) => {
    if (!guidance) return
    const newOptions = [...guidance.options]
    newOptions[index] = { ...newOptions[index], ...updates }
    onGuidanceChange({ ...guidance, options: newOptions })
  }

  const updateText = (field: 'h1' | 'p', value: string) => {
    if (!guidance) return
    onGuidanceChange({
      ...guidance,
      h1: field === 'h1' ? value : guidance.h1 || '',
      p: field === 'p' ? value : guidance.p || '',
      options: guidance.options,
    })
  }

  const enableGuidance = () => {
    onGuidanceChange({
      h1: '',
      p: '',
      options: [{ type: 'continue', buttonText: 'Continue' }],
    })
  }

  if (!guidance) {
    return (
      <div className="flex gap-2 justify-center p-4 border-2 border-dashed rounded-lg bg-gray-50">
        <div className="flex-1">
          <p className="mb-3 text-sm text-gray-600 text-center">
            No guidance section added. Guidance provides context and navigation
            options.
          </p>
        </div>
        <Button onClick={enableGuidance} variant="primary" className="w-auto">
          <Plus className="mr-2 h-4 w-4" /> Add Guidance Section
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4 rounded-lg border bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between bg-gray-50 p-3 rounded text-xs font-semibold uppercase text-gray-500">
        <span>Guidance Section</span>
        <Button
          variant="tertriary"
          onClick={() => onGuidanceChange(null)}
          className="h-6 p-0 text-gray-400 hover:text-red-500"
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-xs font-medium text-gray-700 block mb-2">
            Position
          </label>
          <div className="flex gap-1 rounded-md bg-gray-50 p-1 w-fit">
            <button
              onClick={() => onPositionChange('start')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                position === 'start'
                  ? 'bg-blue-600 text-white'
                  : 'bg-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              Start
            </button>
            <button
              onClick={() => onPositionChange('end')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                position === 'end'
                  ? 'bg-blue-600 text-white'
                  : 'bg-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              End
            </button>
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-gray-700 block mb-1">
            Heading (optional)
          </label>
          <Input
            value={guidance.h1 || ''}
            onChange={(e) => updateText('h1', e.target.value)}
            placeholder="e.g., Great job!"
          />
        </div>

        <div>
          <label className="text-xs font-medium text-gray-700 block mb-1">
            Text (optional)
          </label>
          <Textarea
            value={guidance.p || ''}
            onChange={(e) => updateText('p', e.target.value)}
            placeholder="Guidance text..."
            className="h-24"
          />
        </div>
      </div>

      <div className="border-t pt-4">
        <div className="flex items-center justify-between mb-3">
          <label className="text-xs font-bold uppercase text-gray-500">
            Options
          </label>
          <Button
            variant="tertriary"
            onClick={addOption}
            className="h-8 text-blue-600 hover:text-blue-700 font-bold text-xs"
          >
            <Plus className="w-3 h-3 mr-1" /> Add Option
          </Button>
        </div>

        <div className="space-y-2">
          {guidance.options.map((option, index) => (
            <div
              key={index}
              className="p-3 border rounded-lg bg-white relative group shadow-sm flex gap-4"
            >
              <div className="flex-1 space-y-3">
                <div className="flex items-center gap-2 bg-gray-50 p-2 rounded text-xs font-semibold uppercase text-gray-500">
                  <span>Option {index + 1}</span>
                  <Button
                    variant="tertriary"
                    onClick={() => removeOption(index)}
                    className="ml-auto h-6 w-6 p-0 text-gray-400 hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-gray-500 block mb-1">
                    Type
                  </label>
                  <select
                    value={option.type}
                    onChange={(e) =>
                      updateOption(index, {
                        type: e.target.value as 'continue' | 'choice',
                      })
                    }
                    className="w-full rounded border border-gray-200 px-2 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="continue">Continue</option>
                    <option value="choice">Choice</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-gray-500 block mb-1">
                    Button Text
                  </label>
                  <Input
                    value={option.buttonText}
                    onChange={(e) =>
                      updateOption(index, { buttonText: e.target.value })
                    }
                    placeholder="Button text"
                    className="text-sm"
                  />
                </div>

                {option.type === 'choice' && (
                  <div>
                    <label className="text-[10px] font-bold uppercase text-gray-500 block mb-1">
                      Value (for branching logic)
                    </label>
                    <Input
                      value={option.value || ''}
                      onChange={(e) =>
                        updateOption(index, { value: e.target.value })
                      }
                      placeholder="e.g., yes, no, option1"
                      className="text-sm"
                    />
                  </div>
                )}
              </div>
            </div>
          ))}

          {guidance.options.length === 0 && (
            <p className="text-center text-xs italic text-gray-400 py-4">
              No options added. Add at least one option.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
