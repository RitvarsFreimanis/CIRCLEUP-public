import { remove, uploadData } from 'aws-amplify/storage'
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  Image as ImageIcon,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import type { ContentNarrativeStage } from '@/types/content'

import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'
import { Textarea } from '@/components/atoms/Textarea'
import { useImages } from '@/hooks/useImages'
import { cn } from '@/lib/utils'

interface NarrativeStagesEditorProps {
  stages: Array<ContentNarrativeStage>
  onChange: (stages: Array<ContentNarrativeStage>) => void
  contentStorageKey: string
}

export function NarrativeStagesEditor({
  stages,
  onChange,
  contentStorageKey,
}: NarrativeStagesEditorProps) {
  const { t } = useTranslation('admin')
  const [uploadingStages, setUploadingStages] = useState<Set<number>>(new Set())

  const imageFileNames = stages
    .map((stage) => stage.imageName)
    .filter((name): name is string => !!name)

  const { data: imageUrls } = useImages({
    params: {
      resourceType: 'content',
      resourceId: contentStorageKey,
      fileNames: imageFileNames,
    },
    enabled: imageFileNames.length > 0,
  })

  const getImageUrlForStage = (index: number): string | undefined => {
    const stage = stages[index]
    if (!stage.imageName || !imageUrls) return undefined

    const imageIndex = imageFileNames.indexOf(stage.imageName)
    if (imageIndex === -1) return undefined

    return imageUrls[imageIndex]?.signedUrl
  }

  const addStage = () => {
    const newStage: ContentNarrativeStage = {
      stage: stages.length,
      text1: '',
      text2: '',
      text3: '',
      buttonText: 'Continue',
      imageName: undefined,
    }
    onChange([...stages, newStage])
  }

  const removeStage = (index: number) => {
    const newStages = [...stages]
    newStages.splice(index, 1)
    newStages.forEach((stage, idx) => {
      stage.stage = idx
    })
    onChange(newStages)
  }

  const moveStage = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return
    if (direction === 'down' && index === (stages.length || 0) - 1) return

    const newStages = [...stages]
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    const temp = newStages[index]
    newStages[index] = newStages[targetIndex]
    newStages[targetIndex] = temp

    newStages.forEach((stage, idx) => {
      stage.stage = idx
    })
    onChange(newStages)
  }

  const updateStage = (
    index: number,
    updates: Partial<ContentNarrativeStage>,
  ) => {
    const newStages = [...stages]
    newStages[index] = { ...newStages[index], ...updates }
    onChange(newStages)
  }

  const handleImageUpload = async (index: number, file: File) => {
    try {
      setUploadingStages((prev) => new Set(prev).add(index))

      const fileExtension = file.name.split('.').pop()
      const timestamp = Date.now()
      const fileName = `stage-${index}-${timestamp}.${fileExtension}`
      const path = `content/${contentStorageKey}/${fileName}`

      await uploadData({
        path,
        data: file,
      }).result

      updateStage(index, { imageName: fileName })
      toast.success(t('imageUploadedSuccessfully'))
    } catch (error) {
      console.error('Upload error:', error)
      toast.error(t('failedToUploadImage'))
    } finally {
      setUploadingStages((prev) => {
        const next = new Set(prev)
        next.delete(index)
        return next
      })
    }
  }

  const removeImage = async (index: number) => {
    const stage = stages[index]
    if (stage.imageName) {
      try {
        const path = `content/${contentStorageKey}/${stage.imageName}`
        await remove({ path })
        toast.success(t('imageDeleted'))
      } catch (error) {
        console.error('Failed to delete image:', error)
        toast.error(t('failedToDeleteImageFromStorage'))
      }
    }

    updateStage(index, { imageName: undefined })
  }

  return (
    <div className="space-y-6">
      {stages.map((stage, index) => (
        <StageCard
          key={index}
          stage={stage}
          index={index}
          totalStages={stages.length || 0}
          onUpdate={(updates) => updateStage(index, updates)}
          onMove={(direction) => moveStage(index, direction)}
          onRemove={() => removeStage(index)}
          onImageUpload={(file) => handleImageUpload(index, file)}
          onImageRemove={() => removeImage(index)}
          isUploading={uploadingStages.has(index)}
          imageUrl={getImageUrlForStage(index)}
        />
      ))}

      <Button
        variant="outline"
        onClick={addStage}
        className="w-full border-dashed py-8 text-gray-500 hover:bg-gray-50 flex flex-col gap-2 h-auto"
      >
        <Plus className="w-5 h-5" />
        <Text variant="body">Add Narrative Stage</Text>
      </Button>
    </div>
  )
}

interface StageCardProps {
  stage: ContentNarrativeStage
  index: number
  totalStages: number
  onUpdate: (updates: Partial<ContentNarrativeStage>) => void
  onMove: (direction: 'up' | 'down') => void
  onRemove: () => void
  onImageUpload: (file: File) => void
  onImageRemove: () => void
  isUploading: boolean
  imageUrl?: string
}

function StageCard({
  stage,
  index,
  totalStages,
  onUpdate,
  onMove,
  onRemove,
  onImageUpload,
  onImageRemove,
  isUploading,
  imageUrl,
}: StageCardProps) {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      onImageUpload(file)
    }
    e.target.value = ''
  }

  return (
    <div className="p-4 border rounded-lg bg-white shadow-sm flex gap-4 transition-all">
      <div className="flex flex-col gap-1 items-center justify-start py-1 text-gray-400">
        <GripVertical className="w-5 h-5 mb-2" />
        <button
          onClick={() => onMove('up')}
          className="hover:text-blue-500 disabled:opacity-30"
          disabled={index === 0}
        >
          <ChevronUp className="w-4 h-4" />
        </button>
        <button
          onClick={() => onMove('down')}
          className="hover:text-blue-500 disabled:opacity-30"
          disabled={index === totalStages - 1}
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4">
        <div className="flex justify-between items-center bg-gray-50 p-2 rounded">
          <Text
            variant="small"
            className="font-semibold uppercase text-gray-500"
          >
            Stage {index + 1}
          </Text>
          <Button
            variant="tertriary"
            onClick={onRemove}
            className="h-6 w-6 p-0 text-gray-400 hover:text-red-500"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Text
              as="label"
              variant="small"
              className="font-bold text-gray-500 uppercase tracking-wider"
            >
              Text 1 (Top)
            </Text>
            <Input
              value={stage.text1 || ''}
              onChange={(e) => onUpdate({ text1: e.target.value })}
              placeholder="e.g. Congratulations!"
            />
          </div>

          <div className="space-y-2">
            <Text
              as="label"
              variant="small"
              className="font-bold text-gray-500 uppercase tracking-wider"
            >
              Button Text
            </Text>
            <Input
              value={stage.buttonText || ''}
              onChange={(e) => onUpdate({ buttonText: e.target.value })}
              placeholder="e.g. Continue"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Text
            as="label"
            variant="small"
            className="font-bold text-gray-500 uppercase tracking-wider"
          >
            Text 2 (Main Title)
          </Text>
          <Textarea
            value={stage.text2 || ''}
            onChange={(e) => onUpdate({ text2: e.target.value })}
            placeholder="e.g. You've completed the challenge!"
            className="h-20"
          />
        </div>

        <div className="space-y-2">
          <Text
            as="label"
            variant="small"
            className="font-bold text-gray-500 uppercase tracking-wider"
          >
            Text 3 (Bottom)
          </Text>
          <Textarea
            value={stage.text3 || ''}
            onChange={(e) => onUpdate({ text3: e.target.value })}
            placeholder="e.g. Keep going to earn more points"
            className="h-20"
          />
        </div>

        <div className="space-y-2 border-t pt-4">
          <div className="flex items-center justify-between">
            <Text
              as="label"
              variant="small"
              className="font-bold text-gray-500 uppercase tracking-wider"
            >
              Stage Image
            </Text>

            <Button
              variant="tertriary"
              onClick={onImageRemove}
              className="h-6 w-6 p-0 text-gray-400 hover:text-red-500"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
          {stage.imageName && imageUrl ? (
            <div className="relative group">
              <img
                src={imageUrl}
                alt="Stage preview"
                className="w-full max-w-sm rounded-lg border border-gray-200"
              />
              <Text variant="small" className="mt-2">
                {stage.imageName}
              </Text>
            </div>
          ) : stage.imageName && !imageUrl ? (
            <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4" />
                <Text variant="small">Loading image...</Text>
              </div>
              <Text variant="small" className="mt-1">
                {stage.imageName}
              </Text>
            </div>
          ) : (
            <div>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                id={`image-upload-${index}`}
                className="hidden"
                disabled={isUploading}
              />
              <label htmlFor={`image-upload-${index}`}>
                <div
                  className={cn(
                    'border-2 border-dashed rounded-lg p-8 flex flex-col items-center gap-3 cursor-pointer transition-colors',
                    isUploading
                      ? 'bg-gray-50 border-gray-300'
                      : 'hover:bg-gray-50 hover:border-blue-400 border-gray-300',
                  )}
                >
                  {isUploading ? (
                    <>
                      <Upload className="w-8 h-8 text-gray-400 animate-pulse" />
                      <Text variant="small" className="text-gray-500">
                        Uploading...
                      </Text>
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-8 h-8 text-gray-400" />
                      <Text
                        variant="small"
                        className="text-gray-600 font-medium"
                      >
                        Click to upload image
                      </Text>
                      <Text variant="small" className="text-gray-400">
                        PNG, JPG, GIF up to 10MB
                      </Text>
                    </>
                  )}
                </div>
              </label>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
