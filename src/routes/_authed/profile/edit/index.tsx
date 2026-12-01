import { useForm } from '@tanstack/react-form'
import {
  Link,
  createFileRoute,
  useMatches,
  useRouter,
} from '@tanstack/react-router'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from 'zod'

import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Text } from '@/components/atoms/Text'
import { ClearBg } from '@/components/organisms/ClearBg'
import { Header } from '@/components/organisms/Header'
import { useUserProfile } from '@/hooks/useUserProfile'

import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { Textarea } from '@/components/atoms/Textarea'
import { useImages } from '@/hooks/useImages'
import { FieldInfo } from '@/utils/utils'

export const Route = createFileRoute('/_authed/profile/edit/')({
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useTranslation(['profile', 'validation', 'common'])
  const router = useRouter()
  const matches = useMatches()
  const context = matches[0].context

  const {
    data: userProfiles,
    updateUserProfileAsync,
    isUpdating,
  } = useUserProfile({
    filter: {
      id: context.userId,
    },
  })

  const userProfile = userProfiles?.[0]
  const profileSchema = z.object({
    name: z.string().min(3, t('validation:nameTooShort')),
    projectId: z.string(),
    bio: z.string(),
  })

  const form = useForm({
    defaultValues: {
      name: '',
      projectId: '',
      bio: '',
    },
    validators: { onSubmit: profileSchema },
    onSubmit: async ({ value }) => {
      if (!userProfile) return

      await updateUserProfileAsync({
        id: context.userId,
        name: value.name,
        projectId: value.projectId,
        bio: value.bio,
      })
      toast.success(t('profile:updateSuccess'))
      router.navigate({ to: '/profile/view/$id', params: { id: '0' } })
    },
  })

  const { data: image, isLoading: isImageLoading } = useImages({
    params: {
      resourceType: 'userdata',
      resourceId: context.userId,
      fileName: userProfile?.profilePictureName || '',
    },
    enabled: !!userProfile?.profilePictureName,
  })

  useEffect(() => {
    if (userProfile) {
      form.setFieldValue('name', userProfile.name || '')
      form.setFieldValue('projectId', userProfile.projectId || '')
      form.setFieldValue('bio', userProfile.bio || '')
    }
  }, [userProfile])

  return (
    <div className="relative flex flex-col pb-8 md:pb-16">
      <ClearBg />
      <Header
        title={t('profile:settings')}
        arrowPositon="left"
        noBorder
        arrowTo="/profile/view/0"
      />
      <div className="flex flex-col p-4 md:p-12 items-center">
        <div className="rounded-[10px] shadow-7 p-4 md:p-14 flex flex-col gap-8 w-full">
          <div>
            <Text
              variant="h4"
              mobileVariant="h3"
              className="text-black! mb-3"
              as="div"
            >
              {t('profile:changePhoto')}
            </Text>
            <div className="flex items-center border rounded-[10px] px-5 py-3">
              {isImageLoading || !image?.[0]?.signedUrl ? (
                <div className="rounded-full size-16 bg-gray-200 animate-pulse" />
              ) : (
                <img
                  src={image[0]?.signedUrl}
                  alt={t('profile:userImage')}
                  className="rounded-full size-16 object-cover"
                />
              )}
              <div className="max-md:hidden ml-5">
                <form.Subscribe
                  selector={(state) => state.values.name}
                  children={(name) => (
                    <Text className="font-bold! text-black!" as="div">
                      {name}
                    </Text>
                  )}
                />
              </div>
              <Link
                to="/profile/edit/avatar"
                className="ml-auto w-fit relative"
              >
                <Button variant="secondary" disabled={isUpdating}>
                  {t('profile:changePhoto')}
                </Button>
              </Link>
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              form.handleSubmit()
            }}
            className="flex flex-col gap-6"
          >
            <form.Field
              name="name"
              children={(field) => (
                <div className="flex flex-col gap-2">
                  <Text
                    variant="h4"
                    mobileVariant="h3"
                    className="text-black!"
                    as="label"
                    htmlFor={field.name}
                  >
                    {t('profile:displayName')}
                  </Text>
                  <Input
                    id={field.name}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    onBlur={field.handleBlur}
                    placeholder={t('profile:displayNamePlaceholder')}
                    className={
                      field.state.meta.errors.length > 0
                        ? 'border-destructive'
                        : ''
                    }
                    disabled={isUpdating}
                  />
                  <FieldInfo field={field} />
                </div>
              )}
            />

            <form.Field
              name="projectId"
              children={(field) => (
                <div className="flex flex-col gap-2">
                  <Text
                    variant="h4"
                    mobileVariant="h3"
                    className="text-black!"
                    as="label"
                    htmlFor={field.name}
                  >
                    {t('profile:projectId')}
                  </Text>
                  <Input
                    id={field.name}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    onBlur={field.handleBlur}
                    placeholder={t('profile:projectIdPlaceholder')}
                    className={
                      field.state.meta.errors.length > 0
                        ? 'border-destructive'
                        : ''
                    }
                    disabled={isUpdating}
                  />
                  <FieldInfo field={field} />
                </div>
              )}
            />

            <form.Field
              name="bio"
              children={(field) => (
                <div className="flex flex-col gap-2">
                  <Text
                    variant="h4"
                    mobileVariant="h3"
                    className="text-black!"
                    as="label"
                    htmlFor={field.name}
                  >
                    {t('profile:bio')}
                  </Text>
                  <Textarea
                    id={field.name}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    onBlur={field.handleBlur}
                    placeholder={t('profile:bioPlaceholder')}
                    className={
                      field.state.meta.errors.length > 0
                        ? 'border-destructive'
                        : ''
                    }
                    disabled={isUpdating}
                  />
                  <FieldInfo field={field} />
                </div>
              )}
            />

            <div className="flex justify-end">
              <form.Subscribe
                selector={(state) => [state.canSubmit, state.isSubmitting]}
                children={([canSubmit]) => (
                  <Button
                    className="md:w-56"
                    type="submit"
                    disabled={!canSubmit || isUpdating}
                  >
                    {isUpdating ? (
                      <LoadingSpinner className="size-5" />
                    ) : (
                      t('profile:saveChanges')
                    )}
                  </Button>
                )}
              />
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
