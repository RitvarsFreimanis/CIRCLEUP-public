import * as React from 'react'
import googleUrl from '@/assets/icons/google.svg'
import facebookUrl from '@/assets/icons/facebook.svg'
import appleUrl from '@/assets/icons/apple.svg'
import emailUrl from '@/assets/icons/email.svg'
import lockUrl from '@/assets/icons/lock.svg'
import chevronDownUrl from '@/assets/icons/chevron-down.svg'
import userUrl from '@/assets/icons/user.svg'
import arrowLeftUrl from '@/assets/icons/arrow-left.svg'
import arrowRightUrl from '@/assets/icons/arrow-right.svg'
import homePlusUrl from '@/assets/icons/home-plus.svg'
import globeUrl from '@/assets/icons/globe.svg'
import gbUrl from '@/assets/icons/gb.svg'
import lvUrl from '@/assets/icons/lv.svg'
import deUrl from '@/assets/icons/de.svg'
import noUrl from '@/assets/icons/no.svg'

const ICON_MAP = {
  google: googleUrl,
  facebook: facebookUrl,
  apple: appleUrl,
  email: emailUrl,
  lock: lockUrl,
  chevronDown: chevronDownUrl,
  user: userUrl,
  arrowLeft: arrowLeftUrl,
  arrowRight: arrowRightUrl,
  homePlus: homePlusUrl,
  globe: globeUrl,
  gb: gbUrl,
  lv: lvUrl,
  no: noUrl,
  de: deUrl,
} as const

export type IconName = keyof typeof ICON_MAP

type IconProps = {
  name?: IconName
  component?: React.FunctionComponent<React.ComponentProps<'svg'>>
  size?: number | string
  className?: string
  color?: string
}

export function Icon({
  name,
  component: Component,
  size = 20,
  className,
  color,
}: IconProps) {
  const iconSrc = name ? ICON_MAP[name] : undefined

  if (Component) {
    return (
      <Component
        width={size}
        height={size}
        className={className}
        fill={color}
      />
    )
  }

  if (iconSrc) {
    return (
      <img
        src={iconSrc}
        width={typeof size === 'number' ? size : undefined}
        height={typeof size === 'number' ? size : undefined}
        className={className}
        alt={name || ''}
        aria-hidden
      />
    )
  }

  return null
}
