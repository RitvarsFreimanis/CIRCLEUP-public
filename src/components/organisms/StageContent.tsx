import { Link } from '@tanstack/react-router'
import { Button } from '@/components/atoms/Button'
import { Text } from '@/components/atoms/Text'
import { ClearBg } from '@/components/organisms/ClearBg'
import { Media } from '@/components/organisms/Media'

interface StageContentProps {
  children: React.ReactNode
  className?: string
}

const StageContentRoot = ({ children, className }: StageContentProps) => (
  <div
    className={`${className} relative flex flex-col items-center pb-16 md:pb-24`}
  >
    <ClearBg />
    {children}
  </div>
)

const StageContentContent = ({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) => <div className={`${className} w-full px-4 md:px-12`}>{children}</div>

const StageContentTitleRoot = ({ children }: { children: React.ReactNode }) => (
  <div className="mb-8 mt-10 md:mt-16">{children}</div>
)

const StageContentTitleText = ({ children }: { children: React.ReactNode }) => (
  <Text variant="h2" mobileVariant="h1" className="text-black!">
    {children}
  </Text>
)

const StageContentSubtitle = ({ children }: { children: React.ReactNode }) => (
  <Text className="mt-4">{children}</Text>
)

const StageContentMedia = ({
  className,
  title,
  fullWidth,
}: {
  className?: string
  title?: string
  fullWidth?: boolean
}) => (
  <div className={`${fullWidth && '-mx-4 md:-mx-12 w-auto'}`}>
    {title && <Text className="text-black! mb-3">{title}</Text>}
    <Media className={className} />
  </div>
)
const StageContentFooter = ({
  to,
  children,
  className,
  ...props
}: {
  to?: string
  children: React.ReactNode
  className?: string
  [key: string]: any
}) => {
  // If 'to' is provided, wrap in Link with Button (old behavior for backward compatibility)
  if (to) {
    return (
      <Link to={to} className={`${className} mt-10 w-80`} {...props}>
        <Button>{children}</Button>
      </Link>
    )
  }

  // If 'to' is not provided, just render children directly (for custom buttons)
  return (
    <div className={`${className} mt-10 flex justify-center`}>{children}</div>
  )
}

StageContentTitleRoot.Subtitle = StageContentSubtitle

export const StageContent = Object.assign(StageContentRoot, {
  Content: StageContentContent,
  Title: Object.assign(StageContentTitleText, {
    Container: StageContentTitleRoot,

    Subtitle: StageContentSubtitle,
  }),
  Media: StageContentMedia,
  Footer: StageContentFooter,
})
