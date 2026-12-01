import { useQuery } from '@tanstack/react-query'
import { list } from 'aws-amplify/storage'
import { createFileRoute, useMatches, useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { amplifyClient } from '@/utils/amplifyClient'

import { Text } from '@/components/atoms/Text'
import { Button } from '@/components/atoms/Button'
import { ClearBg } from '@/components/organisms/ClearBg'
import { Header } from '@/components/organisms/Header'
import { useImages } from '@/hooks/useImages'
import { useUserProfile } from '@/hooks/useUserProfile'
import UploadIcon from '@/assets/icons/upload.svg?react'

export const Route = createFileRoute('/_authed/profile/edit/avatar')({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['profile', 'common'])
  const router = useRouter()
  const matches = useMatches()
  const context = matches[0].context

  const {
    data: userProfiles,
    updateUserProfileAsync,
    isUpdating,
  } = useUserProfile({
    filter: { id: context.userId },
  })

  const userProfile = userProfiles?.[0]

  const [selectedPreset, setSelectedPreset] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const { data: presetFilenames = [], isLoading: isLoadingPresets } = useQuery({
    queryKey: ['preset-avatars'],
    queryFn: async () => {
      const result = await list({ path: 'content/avatars/' })
      return result.items
        .map((item) => item.path.replace('content/avatars/', ''))
        .filter(Boolean)
    },
    staleTime: 5 * 60 * 1000,
  })

  const { data: presetImages } = useImages({
    params: {
      resourceType: 'content',
      resourceId: 'avatars',
      fileNames: presetFilenames,
    },
    enabled: presetFilenames.length > 0,
  })

  const { data: currentImage } = useImages({
    params: {
      resourceType: 'userdata',
      resourceId: context.userId,
      fileName: userProfile?.profilePictureName || '',
    },
    enabled: !!userProfile?.profilePictureName,
  })

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setSelectedFile(file)
    setSelectedPreset(null)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const handlePresetSelect = (filename: string) => {
    setSelectedPreset(filename)
    setSelectedFile(null)
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
      setPreviewUrl(null)
    }
  }

  const handleSave = async () => {
    if (selectedFile) {
      await updateUserProfileAsync(
        {
          id: context.userId,
          imageFile: selectedFile,
          profileImageModerationStatus: 'PENDING',

        },
        {
          onSuccess: () =>
            toast.success(t('profile:pictureUpdateSuccess')),
        },
      )

      await amplifyClient.mutations.moderateImage({
        resourceType: 'UserProfile',
        resourceId: context.userId,
      })

    } else if (selectedPreset) {
      await updateUserProfileAsync({
        id: context.userId,
        profilePictureName: `content/avatars/${selectedPreset}`,
        profileImageModerationStatus: 'APPROVED',


      })

      toast.success(t('profile:pictureUpdateSuccess'))
    }

    router.navigate({ to: '/profile/edit' })
  }

  const displayImageUrl =
    previewUrl ??
    (selectedPreset
      ? presetImages?.[presetFilenames.indexOf(selectedPreset)]?.signedUrl
      : currentImage?.[0]?.signedUrl)

  return (
    <div className="relative flex flex-col pb-8 md:pb-16">
      <ClearBg />
      <Header
        title={t('profile:changePhoto')}
        arrowPositon="left"
        noBorder
        arrowTo="/profile/edit"
      />
      <div className="p-4 md:p-12">
        <div className="rounded-[10px] shadow-7 p-10 md:p-14 flex flex-col max-md:items-center gap-8 w-full">
          <Text variant="h3-mobile" className="text-black!">
            {t('profile:chooseAvatar')}
          </Text>
          {isLoadingPresets ? (
            <div className="grid grid-cols-3 md:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-full aspect-square bg-gray-200 animate-pulse"
                />
              ))}
            </div>
          ) : presetFilenames.length === 0 ? (
            <Text variant="secondary-small">
              {t('profile:noPresetAvatars')}
            </Text>
          ) : (
            <div className="grid grid-cols-3 md:grid-cols-4 gap-4">
              {presetFilenames.map((filename, i) => (
                <button
                  key={filename}
                  type="button"
                  onClick={() => handlePresetSelect(filename)}
                  className={`rounded-full aspect-square overflow-hidden border-4 transition-colors ${selectedPreset === filename
                    ? 'border-accent'
                    : 'border-transparent'
                    }`}
                >
                  {presetImages?.[i]?.signedUrl ? (
                    <img
                      src={presetImages[i].signedUrl}
                      alt={`Avatar ${i + 1}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gray-200 animate-pulse rounded-full" />
                  )}
                </button>
              ))}
            </div>
          )}

          <div className="bg-border h-px w-full" />

          <Text variant="h3-mobile" className="text-black!">
            {t('profile:uploadYourPhoto')}
          </Text>
          <div className="md:grid grid-cols-4 flex justify-center">
            <div className="relative rounded-full aspect-square shrink-0 border max-md:w-1/3">
              {displayImageUrl ? (
                <img
                  src={displayImageUrl}
                  alt={t('common:userImage')}
                  className="w-full h-full object-cover rounded-full"
                />
              ) : (
                <div className="flex flex-col gap-2 items-center justify-center h-full">
                  <UploadIcon />
                  <Text className="font-medium! text-primary!">
                    {t('profile:uploadPhoto')}
                  </Text>
                  <Text>{t('profile:uploadSizeLimit')}</Text>
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="absolute inset-0 opacity-0 cursor-pointer z-10 w-full h-full"
                disabled={isUpdating}
              />
            </div>
          </div>

          <div className="bg-border h-px w-full" />
          <div className="flex max-md:flex-col justify-end items-center gap-4 md:gap-8">
            <Text variant="secondary-small">
              {t('profile:canChangeAnytime')}
            </Text>
            <div className="flex items-center gap-5">
              <Button
                variant="secondary"
                onClick={() => router.navigate({ to: '/profile/edit' })}
                disabled={isUpdating}
              >
                {t('common:cancel')}
              </Button>
              <Button
                onClick={handleSave}
                disabled={isUpdating || (!selectedFile && !selectedPreset)}
              >
                {t('profile:saveChanges')}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
