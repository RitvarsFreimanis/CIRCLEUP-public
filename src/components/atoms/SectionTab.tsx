import React from 'react'

import ExclamationIcon from '@/assets/icons/exclamation.svg?react'

interface SectionTabProps {
  label: string
  selected?: boolean
  alternative?: boolean
  indicator?: boolean
  onClick?: () => void
}

export const SectionTab: React.FC<SectionTabProps> = ({
  label,
  selected = false,
  alternative = false,
  indicator = false,
  onClick,
}) => {
  const styles = () => {
    switch (alternative) {
      case true:
        return `cursor-pointer w-min whitespace-nowrap rounded-full py-2.5 px-5 text-sm text-black ${selected ? 'bg-border' : 'bg-white'}`
      case false:
        return `px-3 cursor-pointer border-b w-min whitespace-nowrap ${selected ? 'border-primary text-primary' : 'border-transparent text-black'}`
    }
  }
  return (
    <button onClick={onClick} className={styles()}>
      <span className="flex items-center gap-1">
        {label}
        {indicator && <ExclamationIcon className="size-6 stroke-[#FEA621]" />}
      </span>
    </button>
  )
}
