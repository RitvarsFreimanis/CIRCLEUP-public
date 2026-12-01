import React from 'react'
import clsx from 'clsx'

interface FilterChipProps {
  label: string
  selected?: boolean
  onClick?: () => void
  className?: string
}

export const FilterChip: React.FC<FilterChipProps> = ({
  label,
  selected = false,
  onClick,
  className,
}) => {
  return (
    <button
      onClick={onClick}
      type="button"
      className={clsx(
        'cursor-pointer inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-md box-border border-border whitespace-nowrap',
        selected && 'bg-primary text-white border-primary',
        className,
      )}
    >
      {label}
    </button>
  )
}
