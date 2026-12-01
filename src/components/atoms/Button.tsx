import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { cn } from '@/utils/utils'

const buttonVariants = cva(
  'px-4 select-none inline-flex items-center justify-center gap-2.5 w-full h-11.5 ease-in cursor-pointer whitespace-nowrap text-center rounded-md text-[15px] font-medium transition-[colors, shadow, opacity] duration-300 outline-none disabled:pointer-events-none box-border border border-transparent',
  {
    variants: {
      variant: {
        primary:
          'bg-accent disabled:bg-grey/60 text-primary disabled:text-grey hover:shadow-2 active:border-primary/20 active:bg-primary-muted active:border-2 disabled:opacity-90',
        secondary:
          'text-grey border-accent hover:bg-accent/10 disabled:border-grey active:bg-grey/60 disabled:opacity-90',
        tertriary:
          'text-grey hover:text-accent active:bg-accent/10 disabled:opacity-50',
        outline:
          'peer placeholder:opacity-50 placeholder:text-grey text-grey border-border w-full rounded-md bg-transparent outline-none disabled:opacity-50',
      },
    },
    defaultVariants: {
      variant: 'primary',
    },
  },
)

function Button({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : 'button'

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
