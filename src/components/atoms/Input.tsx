import * as React from 'react'

import { cn } from '@/utils/utils'

interface InputProps extends React.ComponentProps<'input'> {
  icon?: React.ReactNode
}

function Input({ className, type, icon, ...props }: InputProps) {
  return (
    <div className="relative w-full">
      <input
        type={type}
        data-slot="input"
        className={cn(
          'peer placeholder:opacity-50 placeholder:text-grey text-grey border-border h-[42px] box-border w-full rounded-md border bg-transparent p-3 text-sm outline-none',
          icon ? 'pl-10' : '',
          'focus-visible:border-background-visual',
          className,
        )}
        {...props}
      />
      {icon && (
        <div
          className={cn(
            'absolute top-3 left-3 flex items-center h-[18px] w-[18px] pointer-events-none',
            'text-grey peer-focus:text-primary',
            className,
          )}
        >
          {icon}
        </div>
      )}
    </div>
  )
}

export { Input }
