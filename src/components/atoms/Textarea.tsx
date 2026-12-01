import * as React from 'react'
import { cn } from '@/utils/utils'

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'placeholder:opacity-50 placeholder:text-grey text-grey border-border box-border w-full rounded-md border bg-transparent p-3 text-sm outline-none',
        'focus-visible:border-background-visual',
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
