export type TimeUnit = 'hours' | 'days' | 'weeks'

export const TIME_CONVERSIONS: Record<TimeUnit, number> = {
  hours: 3600,
  days: 86400,
  weeks: 604800,
}

export function secondsToUnit(seconds: number, unit: TimeUnit): number {
  return seconds / TIME_CONVERSIONS[unit]
}

export function unitToSeconds(value: number, unit: TimeUnit): number {
  return value * TIME_CONVERSIONS[unit]
}

export function bestUnitForSeconds(seconds: number): {
  value: number
  unit: TimeUnit
} {
  if (seconds % TIME_CONVERSIONS.weeks === 0) {
    return { value: secondsToUnit(seconds, 'weeks'), unit: 'weeks' }
  }
  if (seconds % TIME_CONVERSIONS.days === 0) {
    return { value: secondsToUnit(seconds, 'days'), unit: 'days' }
  }
  return { value: secondsToUnit(seconds, 'hours'), unit: 'hours' }
}
