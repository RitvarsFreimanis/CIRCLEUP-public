import { Plus, Trash2 } from 'lucide-react'
import type { ContentDiagnosticQuestion } from '@/types/content'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { Textarea } from '@/components/atoms/Textarea'

interface DiagnosticQuestionsEditorProps {
  questions: Array<ContentDiagnosticQuestion>
  onChange: (questions: Array<ContentDiagnosticQuestion>) => void
}

export function DiagnosticQuestionsEditor({
  questions,
  onChange,
}: DiagnosticQuestionsEditorProps) {
  const addQuestion = () => {
    onChange([
      ...questions,
      {
        question: '',
        answers: [
          { checkbox_text: '', value: '' },
          { checkbox_text: '', value: '' },
        ],
      },
    ])
  }

  const removeQuestion = (index: number) => {
    const newQuestions = [...questions]
    newQuestions.splice(index, 1)
    onChange(newQuestions)
  }

  const updateQuestionText = (index: number, text: string) => {
    const newQuestions = [...questions]
    newQuestions[index].question = text
    onChange(newQuestions)
  }

  const updateAnswerText = (qIndex: number, aIndex: number, text: string) => {
    const newQuestions = [...questions]
    newQuestions[qIndex].answers[aIndex].checkbox_text = text
    onChange(newQuestions)
  }

  const updateAnswerValue = (qIndex: number, aIndex: number, value: string) => {
    const newQuestions = [...questions]
    newQuestions[qIndex].answers[aIndex].value = value
    onChange(newQuestions)
  }

  const addAnswer = (qIndex: number) => {
    const newQuestions = [...questions]
    newQuestions[qIndex].answers.push({ checkbox_text: '', value: '' })
    onChange(newQuestions)
  }

  const removeAnswer = (qIndex: number, aIndex: number) => {
    const newQuestions = [...questions]
    newQuestions[qIndex].answers.splice(aIndex, 1)
    onChange(newQuestions)
  }

  return (
    <div className="space-y-6">
      {questions.map((q, qIndex) => (
        <div
          key={qIndex}
          className="p-4 border rounded-lg bg-white relative group shadow-sm"
        >
          <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="tertriary"
              onClick={() => removeQuestion(qIndex)}
              className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
              title="Remove question"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>

          <div className="mb-4 pr-8">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1 block">
              Diagnostic Question {qIndex + 1}
            </label>
            <Textarea
              value={q.question}
              onChange={(e) => updateQuestionText(qIndex, e.target.value)}
              placeholder="Enter question text..."
              className="resize-none h-20"
            />
          </div>

          <div className="space-y-2 pl-4 border-l-2 border-gray-100">
            <label className="text-xs font-medium text-gray-500 block mb-2">
              Options (Text & Value)
            </label>
            {q.answers.map((a, aIndex) => (
              <div key={aIndex} className="flex items-center gap-2">
                <Input
                  value={a.checkbox_text}
                  onChange={(e) =>
                    updateAnswerText(qIndex, aIndex, e.target.value)
                  }
                  placeholder={`Option ${aIndex + 1} text`}
                  className="h-9 text-sm flex-3"
                />
                <Input
                  value={a.value}
                  onChange={(e) =>
                    updateAnswerValue(qIndex, aIndex, e.target.value)
                  }
                  placeholder="Value"
                  className="h-9 text-sm flex-1"
                />
                <Button
                  variant="tertriary"
                  onClick={() => removeAnswer(qIndex, aIndex)}
                  className="h-8 w-8 p-0 text-gray-400 hover:text-red-500"
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            ))}
            <Button
              variant="tertriary"
              onClick={() => addAnswer(qIndex)}
              className="text-xs text-blue-500 h-8 justify-start px-0 hover:text-blue-700 hover:bg-transparent"
            >
              <Plus className="w-3 h-3 mr-1" /> Add Option
            </Button>
          </div>
        </div>
      ))}

      <Button
        variant="outline"
        onClick={addQuestion}
        className="w-full border-dashed py-6 text-gray-500 hover:bg-gray-50"
      >
        <Plus className="w-4 h-4 mr-2" /> Add New Diagnostic Question
      </Button>
    </div>
  )
}
