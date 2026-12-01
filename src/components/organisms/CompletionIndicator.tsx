import CheckIcon from '@/assets/icons/check.svg?react'

export function CompletionIndicator({ completed }: { completed: boolean }) {
  return (
    <div
      className={`${completed ? 'bg-accent border-accent' : 'bg-white'} box-border flex items-center justify-center rounded-full border size-5`}
    >
      {completed && <CheckIcon className="size-4" />}
    </div>
  )
}
