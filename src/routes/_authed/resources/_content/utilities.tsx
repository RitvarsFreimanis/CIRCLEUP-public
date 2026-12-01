import { Link, createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'

import { useTranslation } from 'react-i18next'
import ArrowRightIcon from '@/assets/icons/arrow-right.svg?react'
import PlusIcon from '@/assets/icons/plus.svg?react'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { StageContent } from '@/components/organisms/StageContent'
import { CompletionIndicator } from '@/components/organisms/CompletionIndicator'
import { NewNoteForm } from '@/components/organisms/NewNoteForm'
import { NewTaskForm } from '@/components/organisms/NewTaskForm'
import { usePersonalTasks } from '@/hooks/useTasks'
import { useNotes } from '@/hooks/useNotes'

export const Route = createFileRoute('/_authed/resources/_content/utilities')({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['resources'])
  const [taskDialogOpen, setTaskDialogOpen] = useState(false)
  const [noteDialogOpen, setNoteDialogOpen] = useState(false)

  const { data: personalTasks, isLoading: tasksLoading } = usePersonalTasks()
  const { data: notes, isLoading: notesLoading } = useNotes()

  return (
    <StageContent className="pt-4 md:pt-38 items-start px-4 md:px-12 gap-6">

      <div className="shadow-5 rounded-2xl p-7 flex flex-col gap-7 w-full">
        <div className="flex items-center justify-between">
          <Text variant="h4" mobileVariant="h3" className="text-black!">
            {t('myNotes')}
          </Text>
          <Button
            onClick={() => setNoteDialogOpen(true)}
            variant="secondary"
            className="rounded-full border-border w-fit text-black"
          >
            <PlusIcon />
            {t('createNote')}
          </Button>
        </div>
        <div className="flex flex-col gap-3">
          {notesLoading && <LoadingSpinner />}
          {!notesLoading && (!notes || notes.length === 0) && (
            <Text>No notes found</Text>
          )}
          {notes?.map((note) => (
            <Link
              key={note.id}
              to="/profile/note/$id"
              params={{ id: note.id }}
              className="flex items-center py-4 pl-6 pr-3 justify-between bg-[#E3E3E333] rounded-md hover:bg-[#E3E3E355] transition-colors"
            >
              <Text variant="ui-label" className="text-black!">
                {note.title || '-'}
              </Text>
              <ArrowRightIcon />
            </Link>
          ))}
        </div>
      </div>

      <NewTaskForm
        dialogOpen={taskDialogOpen}
        setDialogOpen={setTaskDialogOpen}
      />
      <NewNoteForm
        dialogOpen={noteDialogOpen}
        setDialogOpen={setNoteDialogOpen}
      />
    </StageContent>
  )
}
