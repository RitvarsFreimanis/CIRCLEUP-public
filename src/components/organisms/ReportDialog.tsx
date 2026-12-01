import { createContext, useContext, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../atoms/Button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../atoms/Dialog'
import { Text } from '../atoms/Text'
import { Textarea } from '../atoms/Textarea'

import type { ReactNode } from 'react'

import { useReports } from '@/hooks/useReports'

interface ReportDialogContextType {
  open: (resourceId?: string, resourceType?: string) => void
  close: () => void
}

const ReportDialogContext = createContext<ReportDialogContextType | undefined>(
  undefined,
)

export function useReportDialog() {
  const context = useContext(ReportDialogContext)
  if (!context) {
    throw new Error(
      'useReportDialog must be used within a ReportDialogProvider',
    )
  }
  return context
}

export function ReportDialogProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation(['forms', 'common'])
  const [isOpen, setIsOpen] = useState(false)
  const [resourceId, setResourceId] = useState<string | undefined>(undefined)
  const [resourceType, setResourceType] = useState<string | undefined>(
    undefined,
  )
  const [content, setContent] = useState('')

  const { createReportAsync } = useReports()

  const open = (id?: string, type?: string) => {
    setResourceId(id)
    setResourceType(type)
    setIsOpen(true)
    setContent('')
  }

  const close = () => {
    setIsOpen(false)
    setTimeout(() => {
      setResourceId(undefined)
      setResourceType(undefined)
      setContent('')
    }, 300)
  }

  const handleSubmit = async () => {
    if (!content.trim()) return

    try {
      await createReportAsync({
        resourceId: resourceId || undefined,
        resourceType: resourceType || 'general',
        content: content,
        createdAt: new Date().toISOString(),
      })
    } catch (error) {
      console.error(error)
    }
    close()
  }

  return (
    <ReportDialogContext.Provider value={{ open, close }}>
      {children}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('forms:reportContent')}</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4 py-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="report-content">
                <Text variant="ui-label" className="text-black!">
                  {t('forms:reportReason')}
                </Text>
              </label>
              <Textarea
                id="report-content"
                placeholder={t('forms:describeIssue')}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="min-h-[120px]"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="tertriary"
              onClick={close}
              className="text-muted-foreground"
            >
              {t('common:cancel')}
            </Button>
            <Button onClick={handleSubmit} disabled={!content.trim()}>
              {t('forms:submitReport')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ReportDialogContext.Provider>
  )
}
