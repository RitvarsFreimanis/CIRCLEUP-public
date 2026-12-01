import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { getUrl, uploadData } from 'aws-amplify/storage'
import { generateHTML } from '@tiptap/html'
import { LoadingSpinner } from '../atoms/LoadingSpinner'

import type { ContentTaskStep } from '@/types/content'

import { Button } from '@/components/atoms/Button'
import { Checkbox } from '@/components/atoms/Checkbox'
import { Text } from '@/components/atoms/Text'
import { useImages } from '@/hooks/useImages'
import { useFreshTiptapContent } from '@/hooks/useFreshTiptapContent'
import { tiptapExtensions } from '@/utils/tiptapConfig'
import { CompletionIndicator } from '@/components/organisms/CompletionIndicator'

interface TaskStepProps {
  step: ContentTaskStep
  index: number
  currentAnswer: any
  onAnswer: (stepIndex: number, value: any) => void
  taskId: string
  userId: string
  isUpdating: boolean
  canExpand: boolean
  isExpanded: boolean
  onToggleExpand: () => void
  readOnly?: boolean
  isTutorial?: boolean
}

export function TaskStep({
  step,
  index,
  currentAnswer,
  onAnswer,
  taskId,
  userId,
  isUpdating,
  canExpand,
  isExpanded,
  onToggleExpand,
  readOnly = false,
  isTutorial = false,
}: TaskStepProps) {
  const { t } = useTranslation('challenges')
  const hasAnswer = currentAnswer !== undefined
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(
    typeof currentAnswer === 'number' ? currentAnswer : null,
  )
  const [textInputValue, setTextInputValue] = useState(
    step.submission.type === 'text_and_image' &&
      typeof currentAnswer === 'object' &&
      currentAnswer?.text
      ? currentAnswer.text
      : typeof currentAnswer === 'string'
        ? currentAnswer
        : '',
  )
  const [uploadedImagePath, setUploadedImagePath] = useState<string>(
    step.submission.type === 'text_and_image' &&
      typeof currentAnswer === 'object' &&
      currentAnswer?.imagePath
      ? currentAnswer.imagePath
      : typeof currentAnswer === 'string'
        ? currentAnswer
        : '',
  )
  const [isUploading, setIsUploading] = useState(false)
  const [resolvedHtml, setResolvedHtml] = useState<string>('')
  const [isResolvingDescription, setIsResolvingDescription] = useState(false)

  const freshDescription = useFreshTiptapContent(
    typeof step.description !== 'string' ? step.description : null,
  )

  const showContent = isTutorial ? true : isExpanded

  const { data: videoUrls } = useImages({
    enabled: showContent && !!step.videos?.length,
    params: {
      resourceType: 'content',
      resourceId: taskId,
      fileNames: step.videos,
    },
  })

  const imagePathToFetch =
    typeof (uploadedImagePath || currentAnswer) === 'string'
      ? uploadedImagePath || currentAnswer
      : ''

  const { data: uploadedImageUrl } = useImages({
    enabled:
      (step.submission.type === 'image_upload' ||
        step.submission.type === 'text_and_image') &&
      imagePathToFetch.startsWith('userdata/'),
    params: {
      resourceType: 'userdata',
      resourceId: userId,
      fileNames: [imagePathToFetch],
    },
  })

  const tiptapSource = useMemo(
    () =>
      typeof step.description === 'string'
        ? null
        : ((freshDescription as typeof step.description) ?? step.description),
    [step.description, freshDescription],
  )

  const parseDescription = (text: string) => {
    const parts = text.split(/(\$\$video-\d+)/g)

    return parts.map((part, i) => {
      const match = part.match(/\$\$video-(\d+)/)
      if (match) {
        const videoIndex = parseInt(match[1], 10)
        const url = videoUrls?.[videoIndex]?.signedUrl

        if (url) {
          return (
            <div key={i} className="mt-4 mb-2">
              <video
                controls
                preload="none"
                className="w-full rounded-md"
                src={url}
              >
                Your browser does not support the video tag.
              </video>
            </div>
          )
        }

        return null
      }

      return (
        <Text key={i} className="text-black! inline">
          {part}
        </Text>
      )
    })
  }

  const resolveMediaUrlsInNode = async (node: any): Promise<any> => {
    if (node == null || typeof node !== 'object') return node

    if (Array.isArray(node)) {
      return Promise.all(node.map(resolveMediaUrlsInNode))
    }

    const cloned: any = { ...node }

    if (Array.isArray(cloned.content)) {
      cloned.content = await Promise.all(
        cloned.content.map(resolveMediaUrlsInNode),
      )
    }

    const mediaType = cloned.type
    const stablePath =
      typeof cloned.attrs?.title === 'string' ? cloned.attrs.title : null

    if ((mediaType === 'image' || mediaType === 'video') && stablePath) {
      try {
        const { url } = await getUrl({ path: stablePath })

        cloned.attrs = {
          ...cloned.attrs,
          src: url.toString(),
          ...(mediaType === 'video' ? { preload: 'none' } : {}),
        }
      } catch (error) {
        console.error(
          'Failed to resolve media URL for task step asset:',
          stablePath,
          error,
        )
      }
    }

    return cloned
  }

  useEffect(() => {
    let cancelled = false

    const buildResolvedHtml = async () => {
      if (!showContent) return

      if (!tiptapSource) {
        setResolvedHtml('')
        return
      }

      setIsResolvingDescription(true)

      try {
        const resolvedDoc = await resolveMediaUrlsInNode(tiptapSource)
        const html = generateHTML(resolvedDoc, tiptapExtensions)

        if (!cancelled) {
          setResolvedHtml(html)
        }
      } catch (error) {
        console.error('Failed to resolve task step media:', error)

        if (!cancelled) {
          setResolvedHtml(generateHTML(tiptapSource, tiptapExtensions))
        }
      } finally {
        if (!cancelled) {
          setIsResolvingDescription(false)
        }
      }
    }

    buildResolvedHtml()

    return () => {
      cancelled = true
    }
  }, [showContent, tiptapSource])

  const handleImageUpload = async (file: File) => {
    setIsUploading(true)

    try {
      const extension = file.name.split('.').pop() || 'jpg'
      const fileName = `task-${taskId}-step-${index}-${Date.now()}.${extension}`
      const path = `userdata/${userId}/tasks/${taskId}/${fileName}`

      await uploadData({ path, data: file }).result

      setUploadedImagePath(path)
      toast.success(t('imageUploadedSuccessfully'))
    } catch (error) {
      console.error('Failed to upload image:', error)
      toast.error(t('failedToUploadImage'))
    } finally {
      setIsUploading(false)
    }
  }

  const handleComplete = () => {
    let value

    if (step.submission.type === 'options') {
      value = selectedOptionIndex
    } else if (step.submission.type === 'text_input') {
      value = textInputValue
    } else if (step.submission.type === 'image_upload') {
      value = uploadedImagePath
    } else if (step.submission.type === 'text_and_image') {
      value = { text: textInputValue, imagePath: uploadedImagePath }
    } else {
      value = true
    }

    onAnswer(index, value)
  }

  useEffect(() => {
    if (isTutorial && currentAnswer === undefined) {
      onAnswer(index, true)
    }
  }, [])

  return (
    <div className="flex flex-col p-4 bg-super-light-grey">
      {!isTutorial && (
        <div
          className={`flex items-center justify-between ${canExpand ? 'cursor-pointer' : 'pointer-events-none cursor-not-allowed opacity-60'}`}
          onClick={onToggleExpand}
        >
          <Text
            variant="ui-label"
            className={hasAnswer ? 'text-grey!' : 'text-primary!'}
          >
            {t('stepLabel', { index: index + 1 })}
          </Text>
          <CompletionIndicator completed={hasAnswer} />
        </div>
      )}

      {showContent && (
        <>
          {typeof step.description === 'string' ? (
            <div className="mt-4">{parseDescription(step.description)}</div>
          ) : isResolvingDescription && !resolvedHtml ? (
            <div className="mt-4">
              <LoadingSpinner />
            </div>
          ) : (
            <div
              className="mt-4 tiptap-content"
              dangerouslySetInnerHTML={{ __html: resolvedHtml }}
            />
          )}

          {step.submission.type === 'text_input' && (
            <div className="mt-4">
              <input
                type="text"
                placeholder={step.submission.placeholder}
                className="w-full border rounded p-2 disabled:opacity-60 disabled:bg-gray-50"
                value={textInputValue}
                onChange={(e) => setTextInputValue(e.target.value)}
                disabled={readOnly}
              />
            </div>
          )}

          {step.submission.type === 'options' && (
            <div className="mt-4 flex flex-col gap-2">
              {step.submission.options?.map((opt, idx) => (
                <div
                  key={idx}
                  role={readOnly ? undefined : 'button'}
                  onClick={
                    readOnly ? undefined : () => setSelectedOptionIndex(idx)
                  }
                  className={`flex items-center gap-2 ${readOnly ? '' : 'cursor-pointer'}`}
                >
                  <Checkbox
                    checked={selectedOptionIndex === idx}
                    onCheckedChange={
                      readOnly ? undefined : () => setSelectedOptionIndex(idx)
                    }
                    disabled={readOnly}
                  />
                  <Text>{opt.checkboxText ?? opt.checkbox_text}</Text>
                </div>
              ))}
            </div>
          )}

          {step.submission.type === 'image_upload' && (
            <div className="mt-4 space-y-3">
              {!readOnly && (
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleImageUpload(file)
                  }}
                  className="hidden"
                  disabled={isUploading}
                />
              )}

              {isUploading && (
                <div className="flex items-center gap-2">
                  <LoadingSpinner />
                  <Text variant="small">{t('uploadingImage')}</Text>
                </div>
              )}

              {uploadedImagePath &&
                !isUploading &&
                uploadedImageUrl?.[0]?.signedUrl && (
                  <div className="space-y-2">
                    <img
                      src={uploadedImageUrl[0].signedUrl}
                      alt="Uploaded preview"
                      className="w-full max-w-md rounded-md border"
                    />
                    <Text variant="small" className="text-green-600">
                      ✓ {t('imageUploaded')}
                    </Text>
                  </div>
                )}
            </div>
          )}

          {step.submission.type === 'text_and_image' && (
            <div className="mt-4 space-y-4">
              <div>
                <Text variant="small" className="mb-2">
                  {t('text')}
                </Text>
                <input
                  type="text"
                  placeholder={step.submission.placeholder}
                  className="w-full border rounded p-2 disabled:opacity-60 disabled:bg-gray-50"
                  value={textInputValue}
                  onChange={(e) => setTextInputValue(e.target.value)}
                  disabled={readOnly}
                />
              </div>

              <div>
                <Text variant="small" className="mb-2">
                  {t('photo')}
                </Text>
                {!readOnly && (
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) handleImageUpload(file)
                    }}
                    className="hidden"
                    disabled={isUploading}
                  />
                )}

                {isUploading && (
                  <div className="flex items-center gap-2">
                    <LoadingSpinner />
                    <Text variant="small">{t('uploadingImage')}</Text>
                  </div>
                )}

                {uploadedImagePath &&
                  !isUploading &&
                  uploadedImageUrl?.[0]?.signedUrl && (
                    <div className="space-y-2">
                      <img
                        src={uploadedImageUrl[0].signedUrl}
                        alt="Uploaded preview"
                        className="w-full max-w-md rounded-md border"
                      />
                      <Text variant="small" className="text-green-600">
                        ✓ {t('imageUploaded')}
                      </Text>
                    </div>
                  )}
              </div>
            </div>
          )}

          {!readOnly &&
            !isTutorial &&
            (step.submission.type === 'image_upload' ? (
              <div className="flex gap-2 mt-5">
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  variant="outline"
                >
                  {uploadedImagePath
                    ? t('changeImage')
                    : (step.submission.buttonText ??
                      step.submission.button_text)}
                </Button>
                <Button onClick={handleComplete} disabled={isUpdating}>
                  {t('common:continue')}
                </Button>
              </div>
            ) : step.submission.type === 'text_and_image' ? (
              <div className="flex gap-2 mt-5">
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  variant="outline"
                >
                  {uploadedImagePath ? t('changeImage') : t('common:uploadImage')}
                </Button>
                {textInputValue.trim().length > 0 && (
                  <Button onClick={handleComplete} disabled={isUpdating}>
                    {step.submission.buttonText ?? step.submission.button_text}
                  </Button>
                )}
              </div>
            ) : (
              <Button
                onClick={handleComplete}
                className="w-fit mt-5"
                disabled={
                  isUpdating ||
                  (step.submission.type === 'options' &&
                    selectedOptionIndex === null) ||
                  (step.submission.type === 'text_input' &&
                    textInputValue.trim().length === 0)
                }
              >
                {step.submission.buttonText ?? step.submission.button_text}
              </Button>
            ))}
        </>
      )}
    </div>
  )
}