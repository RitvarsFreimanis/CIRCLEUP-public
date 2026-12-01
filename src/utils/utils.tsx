import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

import type { AnyFieldApi } from '@tanstack/react-form'
import type { ClassValue } from 'clsx'

import { Text } from '@/components/atoms/Text'

export function cn(...inputs: Array<ClassValue>) {
  return twMerge(clsx(inputs))
}

export function FieldInfo({ field }: { field: AnyFieldApi }) {
  const { meta } = field.state
  if (meta.isValidating) return <>Validating...</>
  if (meta.isTouched && !meta.isValid)
    return (
      <Text variant="secondary-small" className="text-destructive!" as="div">
        {meta.errors.map((e) => e.message).join(', ')}
      </Text>
    )
  return null
}
export const truncateText = (text?: string | null, maxLength = 20) => {
  if (!text) return ''
  return text.length > maxLength ? text.slice(0, maxLength) + '…' : text
}

export function safeJsonParse<T>(value: unknown, fallback?: T): T | undefined {
  if (!value) return fallback
  if (typeof value !== 'string') return value as T

  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

export function isInDateRange(startTime, endTime) {
  const currentDate = new Date()
  const startDate = new Date(startTime)
  const endDate = new Date(endTime)

  if (startDate < currentDate && endDate > currentDate) {
    return true
  } else if (startDate < currentDate && !endDate) {
    return true
  } else if (!startDate && endDate > currentDate) {
    return true
  } else if (!startDate && !endDate) {
    return true
  } else {
    return false
  }
}
