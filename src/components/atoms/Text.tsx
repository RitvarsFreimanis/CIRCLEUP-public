import React from 'react'
import clsx from 'clsx'

type Variant =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h3-mobile'
  | 'h4'
  | 'body'
  | 'small'
  | 'secondary-small'
  | 'ui-label'

type TextProps<T extends React.ElementType = 'span'> = {
  variant?: Variant
  mobileVariant?: Variant
  as?: T
  className?: string
  children?: React.ReactNode
} & React.ComponentPropsWithoutRef<T>

const variantStyleMap: Record<Variant, string> = {
  h1: 'text-[32px] leading-[40px] font-bold md:text-[48px] md:leading-[56px]',
  h2: 'text-[26px] leading-[34px] font-bold md:text-[36px] md:leading-[44px]',
  h3: 'text-[20px] leading-[28px] font-semibold md:text-[28px] md:leading-[36px]',
  'h3-mobile': 'text-[20px] leading-[28px] font-semibold',
  h4: 'text-[20px] leading-[28px] font-semibold md:text-[22px] md:leading-[30px]',
  body: 'text-[16px] leading-[24px] font-normal',
  small: 'text-[14px] leading-none font-normal',
  'secondary-small': 'text-[14px] leading-none font-normal md:leading-[20px]',
  'ui-label':
    'text-[15px] leading-[20px] font-medium md:text-[16px] md:leading-[20px]',
}

const defaultElementMap: Record<Variant, React.ElementType> = {
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
  'h3-mobile': 'h3',
  h4: 'h4',
  body: 'p',
  small: 'span',
  'secondary-small': 'span',
  'ui-label': 'span',
}

export const Text = <T extends React.ElementType = 'span'>({
  variant = 'body',
  mobileVariant,
  as,
  className,
  children,
  ...props
}: TextProps<T>) => {
  const desktopVariant = variant
  const mobileVariantFinal = mobileVariant || variant

  const baseStyle = variantStyleMap[desktopVariant]
  const mobileStyle = variantStyleMap[mobileVariantFinal]

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  const Component = as || defaultElementMap[desktopVariant] || 'span'

  return (
    <Component
      className={clsx(
        // Mobile-first: apply mobile styles first, then override with md: for desktop
        mobileStyle.replace(/md:/g, ''),
        baseStyle.split(' ').filter((cls) => cls.startsWith('md:')),
        'text-grey',
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  )
}
