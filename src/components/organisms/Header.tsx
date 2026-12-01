import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { Text } from '@/components/atoms/Text'
import { Icon } from '@/components/atoms/Icon'
import { cn } from '@/utils/utils'

interface HeaderProps {
  children?: ReactNode
  arrowTo?: string
  arrowPositon?: 'left' | 'right'
  arrowText?: string
  onArrowClick?: () => void
  className?: string
  title?: string
  mobileTitle?: string
  noBorder?: boolean
  sticky?: boolean
  [key: string]: any
}

export function Header({
  children,
  arrowTo,
  arrowPositon,
  arrowText,
  onArrowClick,
  className,
  title,
  mobileTitle,
  noBorder,
  sticky,
  ...props
}: HeaderProps) {
  return (
    <div
      className={cn(
        'z-10 flex items-center justify-center w-full min-h-20 md:min-h-26',
        className,
        !noBorder && 'border-b',
        sticky ? 'sticky top-0 bg-white' : 'relative',
      )}
    >
      {arrowPositon && (
        <>
          {arrowTo ? (
            <Link
              to={arrowTo}
              className={`flex gap-2.5 items-center absolute top-1/2 -translate-y-1/2 ${arrowPositon == 'left' ? 'left-4 md:left-12' : 'right-4 md:right-12'}`}
              {...props}
            >
              {arrowText && arrowPositon == 'right' && (
                <Text variant="small" className="text-black!">
                  {arrowText}
                </Text>
              )}
              <div className="bg-background rounded-full p-2 shadow-3">
                {arrowPositon == 'left' ? (
                  <Icon name="arrowLeft" />
                ) : (
                  <Icon name="arrowRight" />
                )}
              </div>

              {arrowText && arrowPositon == 'left' && (
                <Text variant="small" className="text-black!">
                  {arrowText}
                </Text>
              )}
            </Link>
          ) : (
            <button
              onClick={onArrowClick}
              className={`flex gap-2.5 items-center absolute top-1/2 -translate-y-1/2 ${arrowPositon == 'left' ? 'left-4 md:left-12' : 'right-4 md:right-12'}'`}
              type="button"
            >
              {arrowText && arrowPositon == 'right' && (
                <Text variant="small" className="text-black!">
                  {arrowText}
                </Text>
              )}
              <div className="bg-background rounded-full p-2 shadow-3">
                {arrowPositon == 'left' ? (
                  <Icon name="arrowLeft" />
                ) : (
                  <Icon name="arrowRight" />
                )}
              </div>

              {arrowText && arrowPositon == 'left' && (
                <Text variant="small" className="text-black!">
                  {arrowText}
                </Text>
              )}
            </button>
          )}
        </>
      )}

      <div
        className={cn(
          'w-full min-w-0 px-16 md:px-24',
          children
            ? 'flex items-center gap-4 max-md:justify-between'
            : 'flex flex-col items-center justify-center',
          arrowPositon && children && 'max-md:pl-16',
        )}
      >
        <Text
          variant="h3-mobile"
          className="max-md:hidden text-black! text-center whitespace-normal break-words leading-tight px-4"
        >
          {title}
        </Text>
        <Text
          variant="h3-mobile"
          className="md:hidden text-black! text-center whitespace-normal break-words leading-tight px-4"
        >
          {mobileTitle || title}
        </Text>

        {children}
      </div>
    </div>
  )
}