import { useTranslation } from 'react-i18next'
import { STORY_CATEGORIES } from './useNewPostForm'
import type { StoryCategory } from './useNewPostForm'
import { Dialog, DialogContent } from '@/components/atoms/Dialog'
import { Text } from '@/components/atoms/Text'

interface CategoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (category: StoryCategory) => void
}

export function CategoryDialog({
  open,
  onOpenChange,
  onSelect,
}: CategoryDialogProps) {
  const { t } = useTranslation('forms')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="p-0 rounded-md border-none gap-0"
        aria-description="Category selection dialog"
      >
        <div className="bg-accent py-2 px-3 rounded-t-md">
          <Text variant="small" className="text-black!">
            {t('categories')}
          </Text>
        </div>
        <div>
          {STORY_CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => {
                onSelect(c)
                onOpenChange(false)
              }}
              className="block w-full text-left cursor-pointer bg-white border-b p-3 last:rounded-b-md"
            >
              <Text variant="ui-label" className="text-black!">
                {c}
              </Text>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
