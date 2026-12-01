'use client'

import * as React from 'react'
import { CheckIcon, ChevronsUpDownIcon } from 'lucide-react'
import { Button } from '@/components/atoms/Button'
import { cn } from '@/utils/utils'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/atoms/Command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/atoms/Popover'

export interface ComboboxItem {
  value: string | number
  label: string
}

interface ComboboxProps {
  items?: Array<ComboboxItem>
  value?: string | number
  onChange?: (value: string | number) => void
  placeholder?: string
  className?: string
  disabled?: boolean
}

export function Combobox({
  items,
  value: controlledValue,
  onChange,
  placeholder = 'Select...',
  className,
  disabled,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const [internalValue, setInternalValue] = React.useState<string | number>('')
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const [triggerWidth, setTriggerWidth] = React.useState<number>(0)

  const value = controlledValue ?? internalValue

  const handleSelect = (selected: string) => {
    if (!controlledValue) setInternalValue(selected === value ? '' : selected)
    onChange?.(
      selected === value
        ? ''
        : isNaN(Number(selected))
          ? selected
          : Number(selected),
    )
    setOpen(false)
  }

  React.useEffect(() => {
    const updateWidth = () => {
      if (triggerRef.current) {
        setTriggerWidth(triggerRef.current.offsetWidth)
      }
    }

    updateWidth()
    const observer = new ResizeObserver(updateWidth)
    if (triggerRef.current) observer.observe(triggerRef.current)

    return () => observer.disconnect()
  }, [])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          ref={triggerRef}
          role="combobox"
          variant="outline"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            'justify-between font-normal w-full',
            !value && 'text-muted-foreground',
            className,
          )}
        >
          {value && items
            ? items.find((item) => item.value === value)?.label
            : placeholder}
          <ChevronsUpDownIcon className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="p-0 z-1002" style={{ width: triggerWidth }}>
        <Command>
          <CommandInput
            placeholder={`Search ${placeholder.toLowerCase()}...`}
          />
          <CommandList>
            <CommandEmpty>No {placeholder.toLowerCase()} found</CommandEmpty>
            {items && (
              <CommandGroup>
                {items.map((item) => (
                  <CommandItem
                    key={item.value}
                    value={String(item.value)}
                    keywords={[item.label]} // 🔥 searchable by label
                    onSelect={handleSelect}
                  >
                    <CheckIcon
                      className={cn(
                        'mr-2 h-4 w-4',
                        value === item.value ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                    {item.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
