import ImagePlaceholderIcon from '@/assets/icons/image-placeholder.svg?react'

interface MediaProps {
  className?: string
}
export const Media = ({ className }: MediaProps) => {
  return (
    <div
      className={`${className} bg-bright-grey w-full shrink-0 aspect-square flex justify-center items-center`}
    >
      <ImagePlaceholderIcon className="size-11" />
    </div>
  )
}
