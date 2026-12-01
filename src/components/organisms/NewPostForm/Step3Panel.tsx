import { useTranslation } from 'react-i18next'
import GlobeIcon from '@/assets/icons/globe.svg?react'
import { Button } from '@/components/atoms/Button'
import { Checkbox } from '@/components/atoms/Checkbox'
import { Text } from '@/components/atoms/Text'
import { useImages } from '@/hooks/useImages'

interface Group {
  id: string
  name: string
  iconFileName?: string | null
  memberCount?: number
}

interface Step3PanelProps {
  selectedGroups: { global: boolean; groups: Array<string> }
  onGlobalChange: (checked: boolean) => void
  onGroupChange: (groupId: string, checked: boolean) => void
  allGroups: Array<Group> | undefined
  onPublish: () => void
  publishDisabled: boolean
}

export function Step3Panel({
  selectedGroups,
  onGlobalChange,
  onGroupChange,
  allGroups,
  onPublish,
  publishDisabled,
}: Step3PanelProps) {
  const { t } = useTranslation('forms')

  return (
    <>
      <div className="flex flex-col max-md:bg-super-light-grey py-10 px-4 md:px-10 pt-4 gap-6">
        <Text variant="h2" className="text-black! max-md:text-center">
          {t('shareInGroup')}
        </Text>
        <Text className="max-md:text-center">{t('shareDescription')}</Text>
      </div>

      <div className="flex flex-col my-6 mx-4 md:mx-10 gap-4">
        <div className="flex border-b pb-5 gap-4 items-start">
          <div className="bg-[#D9D9D9] rounded-full p-1.5">
            <GlobeIcon className="size-5" />
          </div>
          <div>
            <div className="flex justify-between items-center mb-3">
              <Text variant="body" mobileVariant="h3" className="text-black!">
                {t('globalFeed')}
              </Text>
              <Checkbox
                disabled
                checked={selectedGroups.global}
                onCheckedChange={(checked) => onGlobalChange(!!checked)}
              />
            </div>
            <Text>{t('globalFeedDescription')}</Text>
          </div>
        </div>

        <Text variant="h4" mobileVariant="h2" className="text-black! mt-1">
          {t('yourGroups')}
        </Text>

        {allGroups && allGroups.length > 0 ? (
          <div className="flex flex-col gap-2">
            {allGroups.map((group) => (
              <GroupSelectItem
                key={group.id}
                group={group}
                checked={selectedGroups.groups.includes(group.id)}
                onCheckedChange={(checked) => onGroupChange(group.id, checked)}
              />
            ))}
          </div>
        ) : (
          <Text className="text-center">{t('noGroupsJoined')}</Text>
        )}
      </div>

      <div className="border-t border-[#F9F9F9] w-full p-4 flex justify-end">
        <Button
          className="rounded-[20px] text-sm w-fit p-2.5 h-fit"
          onClick={onPublish}
          disabled={publishDisabled}
        >
          {t('publishPost')}
        </Button>
      </div>
    </>
  )
}

interface GroupSelectItemProps {
  group: Group
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}

function GroupSelectItem({
  group,
  checked,
  onCheckedChange,
}: GroupSelectItemProps) {
  const { data: iconImages } = useImages({
    params: {
      resourceType: 'group',
      resourceId: group.id,
      fileName: group.iconFileName ?? '',
    },
    enabled: !!group.iconFileName,
  })

  const iconUrl = iconImages?.[0]?.signedUrl

  return (
    <div className="flex justify-between items-center">
      <div className="flex items-center gap-3">
        <div className="size-8 rounded-full bg-gray-200 overflow-hidden flex items-center justify-center">
          {iconUrl ? (
            <img
              src={iconUrl}
              alt={group.name}
              className="size-full object-cover"
            />
          ) : (
            <Text variant="small" className="text-gray-500">
              {group.name.charAt(0).toUpperCase()}
            </Text>
          )}
        </div>
        <div>
          <Text className="text-black! font-bold!">{group.name}</Text>
          {group.memberCount !== undefined && (
            <Text variant="small">{group.memberCount} members</Text>
          )}
        </div>
      </div>
      <Checkbox
        checked={checked}
        onCheckedChange={(checkedState) => onCheckedChange(!!checkedState)}
      />
    </div>
  )
}
