import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'

interface InfoStepsEditorProps {
  steps: Array<string>
  onChange: (steps: Array<string>) => void
}

export function InfoStepsEditor({ steps, onChange }: InfoStepsEditorProps) {
  const addStep = () => onChange([...steps, ''])

  const removeStep = (index: number) => {
    const next = [...steps]
    next.splice(index, 1)
    onChange(next)
  }

  const updateStep = (index: number, value: string) => {
    const next = [...steps]
    next[index] = value
    onChange(next)
  }

  return (
    <div className="space-y-2">
      {steps?.map((step, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="text-xs text-gray-400 w-4 shrink-0">{i + 1}</span>
          <Input
            value={step}
            onChange={(e) => updateStep(i, e.target.value)}
            placeholder={`Step ${i + 1}`}
            className="h-9 text-sm"
          />
          <Button
            variant="tertriary"
            onClick={() => removeStep(i)}
            className="h-8 w-8 p-0 text-gray-400 hover:text-red-500"
          >
            <Trash2 className="w-3 h-3" />
          </Button>
        </div>
      ))}
      <Button
        variant="tertriary"
        onClick={addStep}
        className="text-xs text-blue-500 h-8 justify-start px-0 hover:text-blue-700 hover:bg-transparent"
      >
        <Plus className="w-3 h-3 mr-1" /> Add Step
      </Button>
    </div>
  )
}
