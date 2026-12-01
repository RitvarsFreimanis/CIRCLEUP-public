import type { ReactNode } from 'react'
import { Text } from '@/components/atoms/Text'

interface BulletListProps {
  title?: string
  children: ReactNode
}

interface BulletListItemProps {
  children: string
}

const BulletListItem = ({ children: text }: BulletListItemProps) => {
  return (
    <li className="list-disc ml-6 mt-5">
      <Text className="text-black!">{text}</Text>
    </li>
  )
}

export const BulletList = ({ title, children }: BulletListProps) => {
  return (
    <div className="mt-8">
      <Text
        variant="h4"
        mobileVariant="h3"
        className="text-black! font-semibold mb-5"
      >
        {title}
      </Text>
      <ul className="list-outside ">{children}</ul>
    </div>
  )
}

BulletList.Item = BulletListItem
