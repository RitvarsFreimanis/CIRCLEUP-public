import { X } from 'lucide-react'
import React, { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import ImagePlaceholderIcon from '@/assets/icons/image-placeholder.svg?react'
import PlusIcon from '@/assets/icons/plus.svg?react'
import { Text } from '@/components/atoms/Text'

interface ImagePickerProps {
  previewUrls: Array<string>
  gridLayout: string
  editable: boolean
  onRemoveImage: (index: number) => void
  onImageChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}

export function ImagePicker({
  previewUrls,
  gridLayout,
  editable,
  onRemoveImage,
  onImageChange,
}: ImagePickerProps) {
  const { t } = useTranslation('forms')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const openFilePicker = () => fileInputRef.current?.click()

  return (
    <div className="bg-super-light-grey w-full md:w-1/2 shrink-0 aspect-square relative overflow-hidden">
      {editable && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={onImageChange}
          className="hidden"
        />
      )}

      {previewUrls.length === 0 ? (
        <div
          className="flex flex-col gap-2 w-full h-full items-center justify-center cursor-pointer"
          onClick={editable ? openFilePicker : undefined}
        >
          <ImagePlaceholderIcon className="size-11" />
        </div>
      ) : (
        <div className={`grid ${gridLayout} w-full items-start`}>
          {previewUrls.map((url, index) => (
            <div key={index} className="relative aspect-square group">
              <img
                src={url}
                alt={`Preview ${index + 1}`}
                className="object-cover w-full h-full"
              />
              {editable && (
                <button
                  onClick={() => onRemoveImage(index)}
                  className="absolute top-1 right-1 bg-black/60 hover:bg-black/80 rounded-full p-1 md:opacity-0 group-hover:opacity-100 transition-opacity"
                  type="button"
                >
                  <X className="size-4 text-white" />
                </button>
              )}
            </div>
          ))}
          {editable && (
            <button
              onClick={openFilePicker}
              className="aspect-square border-2 border-dashed border-grey/30 hover:border-grey/60 flex flex-col items-center justify-center gap-1 bg-white/50 hover:bg-white/70 transition-all"
              type="button"
            >
              <PlusIcon className="size-6 text-grey" />
              <Text variant="small" className="text-grey text-center px-2">
                {t('addMore')}
              </Text>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
