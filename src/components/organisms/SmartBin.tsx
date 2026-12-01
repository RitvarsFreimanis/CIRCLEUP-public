import { useForm } from '@tanstack/react-form'
import { Html5Qrcode } from 'html5-qrcode'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { toast } from 'sonner'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'

import { useMatches } from '@tanstack/react-router'
import type { ChallengeCategory } from '@/types/challenge'
import type { TimeRange } from '@/types/smartbin'
import DotIcon from '@/assets/icons/dots.svg?react'
import PlusIcon from '@/assets/icons/plus.svg?react'
import QrCodeIcon from '@/assets/icons/qr-code.svg?react'
import { LoadingSpinner } from '@/components/atoms/LoadingSpinner'
import { Button } from '@/components/atoms/Button'
import { Dialog, DialogContent, DialogTitle } from '@/components/atoms/Dialog'
import { Input } from '@/components/atoms/Input'
import { Text } from '@/components/atoms/Text'
import { Tabs, TabsList, TabsTrigger } from '@/components/atoms/Tabs.tsx'
import { useHousehold } from '@/hooks/useHousehold'
import { useSmartbinMetrics, useSmartbins } from '@/hooks/useSmartbin'
import { FieldInfo } from '@/utils/utils'
import { useUserProfile } from '@/hooks/useUserProfile.ts'
import QuestionIcon from '@/assets/icons/question.svg?react'
import { translateCategory } from '@/utils/categoryTranslation'

type WasteType = 'General' | 'Paper' | 'Plastic' | 'Bio'
type Category = 'General' | 'Packaging' | 'Textile' | 'Food' | 'Electronics'
type SmartBinCleanupRange = 'hour' | 'day' | 'week' | 'all'

interface QrScannerDialogProps {
  open: boolean
  onClose: () => void
  onScan: (decodedText: string) => void
}

const CATEGORY = [
  'General',
  'Packaging',
  'Textile',
  'Food',
  'Electronics',
] as const

const wasteCategoryMap: Record<WasteType, Category> = {
  General: 'General',
  Paper: 'Packaging',
  Plastic: 'Packaging',
  Bio: 'Food',
}

const getWasteTypeTranslationKey = (wasteType: WasteType): string => {
  const mapping: Record<WasteType, string> = {
    General: 'households:wasteTypeMapGeneral',
    Paper: 'households:wasteTypeMapPaper',
    Plastic: 'households:wasteTypeMapPlastic',
    Bio: 'households:wasteTypeMapBio',
  }
  return mapping[wasteType]
}

const getMonthIndex = (monthText: string): number | undefined => {
  const monthMap: Record<string, number> = {
    Jan: 0,
    Feb: 1,
    Mar: 2,
    Apr: 3,
    May: 4,
    Jun: 5,
    Jul: 6,
    Aug: 7,
    Sep: 8,
    Oct: 9,
    Nov: 10,
    Dec: 11,
  }

  return monthMap[monthText]
}

function SmartBinCard({ bin }: { bin: any }) {
  const { t } = useTranslation(['households', 'common'])
  const [timeRange, setTimeRange] = useState<TimeRange>('daily')
  const [menuOpen, setMenuOpen] = useState(false)
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false)
  const [cleanupDialogOpen, setCleanupDialogOpen] = useState(false)


  const { data = [], isLoading, isError } = useSmartbinMetrics(bin.id, timeRange)
  {/* 
  const DEBUG_BIN_ID = ''

  const { data = [], isLoading, isError } = useSmartbinMetrics(
    DEBUG_BIN_ID || bin.id,
    timeRange,
  )
 */}

  const {
    deleteSmartbinAsync,
    cleanupSmartbinDataAsync,
    isDeleting,
    isCleaningData,
  } = useSmartbins() as any

  const sortedData = useMemo(() => {
    const getDateTimestamp = (label: string) => {
      const currentYear = new Date().getFullYear()

      if (timeRange === 'daily') {
        const match = label.match(/^(\d{1,2}) ([A-Za-z]{3})$/)

        if (!match) return Number.MAX_SAFE_INTEGER

        const day = Number(match[1])
        const month = getMonthIndex(match[2])

        if (month === undefined) return Number.MAX_SAFE_INTEGER

        return new Date(currentYear, month, day).getTime()
      }

      if (timeRange === 'weekly') {
        const match = label.match(/^Week of (\d{1,2}) ([A-Za-z]{3})$/)

        if (!match) return Number.MAX_SAFE_INTEGER

        const day = Number(match[1])
        const month = getMonthIndex(match[2])

        if (month === undefined) return Number.MAX_SAFE_INTEGER

        return new Date(currentYear, month, day).getTime()
      }

      if (timeRange === 'monthly') {
        const parsed = new Date(`1 ${label}`)

        if (Number.isNaN(parsed.getTime())) {
          return Number.MAX_SAFE_INTEGER
        }

        return parsed.getTime()
      }

      return Number.MAX_SAFE_INTEGER
    }

    return [...data].sort(
      (a, b) => getDateTimestamp(a.date) - getDateTimestamp(b.date),
    )
  }, [data, timeRange])

  const handleCleanupData = async (range: SmartBinCleanupRange) => {
    try {
      await cleanupSmartbinDataAsync({ id: bin.id, range })
      setCleanupDialogOpen(false)
      setMenuOpen(false)
      toast.success(t('households:dataCleanupStarted'))
    } catch (error) {
      console.error('Failed to cleanup smartbin data:', error)
      toast.error(t('households:dataCleanupFailed'))
    }
  }

  const handleRemoveBin = async (deleteData: boolean) => {
    try {
      await deleteSmartbinAsync({ id: bin.id, deleteData })
      setRemoveDialogOpen(false)
      setMenuOpen(false)
      toast.success(t('households:smartBinRemoved'))
    } catch (error) {
      console.error('Failed to delete smartbin:', error)
      toast.error(t('households:removeSmartBinFailed'))
    }
  }

  return (
    <div>
      <div className="flex gap-4 justify-center items-center mb-4 relative">
        <Text variant="ui-label">{bin.name}</Text>
        <Text variant="ui-label">({t(translateCategory(bin.category))})</Text>
        <button
          onClick={() => setMenuOpen(true)}
          className="cursor-pointer absolute right-0"
        >
          <DotIcon />
        </button>
      </div>

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent
          className="p-0 rounded-md border-none gap-0"
          aria-description="SmartBin actions dialog"
          aria-describedby={undefined}
        >
          <DialogTitle className="sr-only">
            {t('households:smartBinActionsFor', { name: bin.name })}
          </DialogTitle>

          <div className="bg-accent py-2 px-3 rounded-t-md">
            <Text variant="small" className="text-black!">
              {bin.name}
            </Text>
          </div>

          <div>
            <button
              onClick={() => setCleanupDialogOpen(true)}
              disabled={isCleaningData}
              className="block w-full text-left cursor-pointer bg-white border-b p-3 hover:bg-gray-50 disabled:opacity-50"
            >
              <Text variant="ui-label">
                {t('households:deleteSmartBinData')}
              </Text>
            </button>

            <button
              onClick={() => setRemoveDialogOpen(true)}
              disabled={isDeleting}
              className="block w-full text-left cursor-pointer bg-white border-b p-3 hover:bg-gray-50 disabled:opacity-50"
            >
              <Text variant="ui-label" className="text-red-600!">
                {isDeleting
                  ? t('households:removingBin')
                  : t('households:removeSmartBin')}
              </Text>
            </button>

            <button
              onClick={() => setMenuOpen(false)}
              disabled={isDeleting || isCleaningData}
              className="block w-full text-left cursor-pointer bg-white p-3 last:rounded-b-md hover:bg-gray-50 disabled:opacity-50"
            >
              <Text variant="ui-label" className="text-black!">
                {t('common:cancel')}
              </Text>
            </button>
          </div>
        </DialogContent>

      </Dialog>

      <Dialog open={cleanupDialogOpen} onOpenChange={setCleanupDialogOpen}>
        <DialogContent aria-description="Delete SmartBin data dialog" aria-describedby={undefined}>
          <DialogTitle>

            {t('households:deleteSmartBinData')}

          </DialogTitle>

          <div className="flex flex-col gap-2 mt-4">
            <Button
              variant="secondary"
              onClick={() => handleCleanupData('hour')}
              disabled={isCleaningData}
            >
              {t('households:deleteLastHourData')}
            </Button>

            <Button
              variant="secondary"
              onClick={() => handleCleanupData('day')}
              disabled={isCleaningData}
            >
              {t('households:deleteLastDayData')}
            </Button>

            <Button
              variant="secondary"
              onClick={() => handleCleanupData('week')}
              disabled={isCleaningData}
            >
              {t('households:deleteLastWeekData')}
            </Button>

            <Button
              onClick={() => handleCleanupData('all')}
              disabled={isCleaningData}
            >
              {t('households:deleteAllSmartBinData')}
            </Button>

            <Button
              variant="outline"
              onClick={() => setCleanupDialogOpen(false)}
              disabled={isCleaningData}
            >
              {t('common:cancel')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={removeDialogOpen} onOpenChange={setRemoveDialogOpen}>
        <DialogContent aria-description="Remove SmartBin confirmation dialog" aria-describedby={undefined}>
          <DialogTitle>

            {t('households:removeSmartBin')}

          </DialogTitle>

          <Text className="text-center">
            {t('households:removeSmartBinDataQuestion')}
          </Text>

          <div className="flex flex-col gap-2 mt-4">
            <Button
              variant="secondary"
              onClick={() => handleRemoveBin(false)}
              disabled={isDeleting}
            >
              {t('households:removeBinKeepData')}
            </Button>

            <Button onClick={() => handleRemoveBin(true)} disabled={isDeleting}>
              {t('households:removeBinDeleteData')}
            </Button>

            <Button
              variant="outline"
              onClick={() => setRemoveDialogOpen(false)}
              disabled={isDeleting}
            >
              {t('common:cancel')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Tabs
        value={timeRange}
        onValueChange={(v) => setTimeRange(v as TimeRange)}
      >
        <TabsList className="w-full mb-4">
          <TabsTrigger value="daily" className="flex-1">
            {t('households:daily')}
          </TabsTrigger>
          <TabsTrigger value="weekly" className="flex-1">
            {t('households:weekly')}
          </TabsTrigger>
          <TabsTrigger value="monthly" className="flex-1">
            {t('households:monthly')}
          </TabsTrigger>
        </TabsList>

        <div className="bg-white rounded-2xl shadow-5 border p-6">
          {isLoading && (
            <div className="flex items-center justify-center h-[300px]">
              <Text variant="small">{t('households:loadingChart')}</Text>
            </div>
          )}

          {isError && (
            <div className="flex items-center justify-center h-[300px]">
              <Text variant="small" className="text-red-600">
                {t('households:failedLoadChart')}
              </Text>
            </div>
          )}

          {!isLoading && !isError && sortedData.length === 0 && (
            <div className="flex items-center justify-center h-[300px]">
              <Text variant="small" className="text-gray-500">
                {t('households:noChartData')}
              </Text>
            </div>
          )}

          {!isLoading && !isError && sortedData.length > 0 && (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={sortedData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 12 }}
                  angle={-45}
                  textAnchor="end"
                  height={80}
                />
                <YAxis
                  label={{
                    value: 'Weight (kg)',
                    angle: -90,
                    position: 'insideLeft',
                    style: { fontSize: 14 },
                  }}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'white',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                  }}
                  formatter={(value?: number) => [
                    `${(value ?? 0).toFixed(2)} kg`,
                    'Weight',
                  ]}
                />
                <Bar dataKey="weight" fill="#057971" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Tabs>
    </div>
  )
}

export const SmartBin = ({
  currentChallengeCat,
}: {
  currentChallengeCat?: ChallengeCategory
}) => {
  const { t } = useTranslation(['households', 'validation', 'common'])
  const matches = useMatches()
  const context = matches[0].context

  const [dialogOpen, setDialogOpen] = useState(false)
  const [wasteTypeDialogOpen, setWasteTypeDialogOpen] = useState(false)
  const [qrScannerOpen, setQrScannerOpen] = useState(false)
  const [selectedWasteType, setSelectedWasteType] = useState<
    WasteType | undefined
  >(undefined)

  const { data: userData } = useUserProfile({ filter: { id: context.userId } })
  const {
    data,
    isLoading: smartbinsLoading,
    createSmartbinAsync,
    isCreating,
  } = useSmartbins()

  const { data: household, isLoading: householdLoading } = useHousehold({
    id: userData?.[0].householdId ?? undefined,
    enabled: !!userData?.[0].householdId,
  })

  const binData = currentChallengeCat
    ? (Array.isArray(data) ? data : []).filter(
      (bin) => bin.category == currentChallengeCat,
    )
    : Array.isArray(data)
      ? data
      : []

  const wasteTypes: Array<WasteType> = ['General', 'Paper', 'Plastic', 'Bio']

  const hasSmartBin = binData.length > 0

  const smartBinSchema = z.object({
    id: z.string().min(1, t('validation:fieldRequired')),
    category: z.enum(CATEGORY),
    name: z.string().min(1, t('validation:fieldRequired')),
    householdId: z.string().min(1),
  })

  const form = useForm({
    defaultValues: {
      id: '',
      category: undefined as Category | undefined,
      name: '',
      householdId: household?.id ?? '',
    },
    validators: { onSubmit: smartBinSchema },
    onSubmit: async ({ value }) => {
      const cleanedValue = {
        id: value.id,
        name: value.name,
        category: value.category,
        householdId: value.householdId,
      }
      try {
        await createSmartbinAsync(cleanedValue)
        handleDismiss()
      } catch (error) {
        console.error('Failed to create smartbin:', error)
      }
    },
  })

  const handleDismiss = () => {
    setDialogOpen(false)
    setSelectedWasteType(undefined)
    form.reset()
  }

  const handleQrScan = (decodedText: string) => {
    form.setFieldValue('id', decodedText)
    toast.success(t('households:qrScannedSuccess'))
  }

  if (smartbinsLoading) {
    return (
      <div className="flex items-center justify-center bg-white px-10 py-16 rounded-2xl shadow-5 border w-full">
        <LoadingSpinner />
      </div>
    )
  }

  return (
    <>
      {hasSmartBin ? (
        <>
          <div className="flex flex-col gap-8">
            {binData?.map((bin) => (
              <SmartBinCard key={bin.id} bin={bin} />
            ))}
          </div>

          <button
            onClick={() =>
              household
                ? setDialogOpen(true)
                : toast.error(t('households:mustBeInHousehold'))
            }
            className="flex flex-col items-center gap-2 group mt-8 mx-auto"
          >
            <div className="bg-accent rounded-full p-4 group-hover:bg-primary transition-colors">
              <PlusIcon className="size-6 text-black group-hover:text-white" />
            </div>
            <Text variant="body" className="text-black! font-bold! mt-2">
              {t('households:addAnotherSmartBin')}
            </Text>
          </button>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center bg-white px-10 py-16 rounded-2xl shadow-5 border w-full">
          <Text variant="h4" className="text-center text-black! mb-8">
            {t('households:youHaveNoSmartBin')}
            <br />
            {currentChallengeCat && (
              <>
                {currentChallengeCat}
                <br />
              </>
            )}
          </Text>
          <button
            onClick={() =>
              household
                ? setDialogOpen(true)
                : toast.error(t('households:mustBeInHousehold'))
            }
            className="flex flex-col items-center gap-2 group"
            disabled={householdLoading}
          >
            <div className="bg-accent rounded-full p-4 group-hover:bg-primary transition-colors">
              <PlusIcon className="size-6 text-black group-hover:text-white" />
            </div>
            <Text variant="body" className="text-black! font-bold! mt-5">
              {t('households:addSmartBin')}
            </Text>
          </button>
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(state) =>
          state ? setDialogOpen(true) : handleDismiss()
        }
      >
        <DialogContent
          className="p-0 w-screen max-md:h-dvh max-md:max-w-none sm:max-w-none md:max-w-[500px] overflow-hidden max-md:rounded-none flex flex-col gap-0"
          aria-description="Add SmartBin dialog"
          aria-describedby={undefined}
        >
          <div className="border-b w-full flex justify-center items-center py-3 sticky top-0 z-10 bg-white">
            <button onClick={handleDismiss} className="absolute left-4">
              <Text variant="ui-label" className="text-[#191919]!">
                {t('common:cancel')}
              </Text>
            </button>
            <DialogTitle>


              {t('households:addSmartBin')}

            </DialogTitle>
          </div>

          <form
            className="flex flex-col p-6 gap-6 overflow-y-auto"
            onSubmit={(e) => {
              e.preventDefault()
              form.handleSubmit()
            }}
          >
            <form.Field
              name="name"
              children={(field) => (
                <div>
                  <Text className="font-bold! mb-2 text-black!">
                    {t('households:smartBinName')}
                  </Text>
                  <Input
                    type="text"
                    placeholder={t('households:enterSmartBinName')}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                  />
                  <FieldInfo field={field} />
                </div>
              )}
            />

            <form.Field
              name="id"
              children={(field) => (
                <div>
                  <Text className="font-bold! mb-2 text-black!">
                    {t('households:binId')}
                  </Text>
                  <Input
                    type="text"
                    placeholder={t('households:enterBinId')}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                  />
                  <FieldInfo field={field} />

                  <div className="flex justify-end pt-2.5 gap-2.5 items-center">
                    <QuestionIcon className="size-4.5 text-grey" />

                    <button
                      type="button"
                      onClick={() =>
                        window.open('/smartbin-instructions', '_blank')
                      }
                    >
                      <Text variant="secondary-small">
                        {t('households:viewInstructions')}
                      </Text>
                    </button>
                  </div>
                </div>
              )}
            />

            <button
              onClick={(e) => {
                e.preventDefault()
                setQrScannerOpen(true)
              }}
              className="flex items-center gap-4"
            >
              <div className="bg-accent p-2 rounded">
                <QrCodeIcon className="size-5" />
              </div>
              <Text variant="small">{t('households:scanQRInstruction')}</Text>
            </button>

            <form.Field
              name="category"
              children={(field) => (
                <div>
                  <Text className="font-bold! mb-2 text-black!">
                    {t('households:wasteType')}
                  </Text>
                  <button
                    className="border rounded-md w-full h-10 flex items-center justify-between px-2.5"
                    onClick={() => setWasteTypeDialogOpen(true)}
                    type="button"
                  >
                    <span
                      className={
                        selectedWasteType
                          ? 'text-black'
                          : 'text-grey opacity-50'
                      }
                    >
                      {selectedWasteType
                        ? t(getWasteTypeTranslationKey(selectedWasteType))
                        : t('households:selectWasteType')}
                    </span>
                    <PlusIcon />
                  </button>
                  <FieldInfo field={field} />
                </div>
              )}
            />

            <Button type="submit" className="mt-2" disabled={isCreating}>
              {isCreating ? t('common:creating') : t('households:addSmartBin')}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={wasteTypeDialogOpen} onOpenChange={setWasteTypeDialogOpen}>
        <DialogContent
          className="p-0 rounded-md border-none gap-0"
          aria-description="Waste type selection dialog"
          aria-describedby={undefined}
        >
          <DialogTitle className="sr-only">
            {t('households:wasteType')}
          </DialogTitle>
          <div className="bg-accent py-2 px-3 rounded-t-md">
            <Text variant="small" className="text-black!">
              {t('households:wasteType')}
            </Text>
          </div>
          <div>
            {wasteTypes.map((type) => (
              <button
                key={type}
                onClick={() => {
                  setSelectedWasteType(type)
                  form.setFieldValue('category', wasteCategoryMap[type])
                  setWasteTypeDialogOpen(false)
                }}
                className="block w-full text-left cursor-pointer bg-white border-b p-3 last:rounded-b-md hover:bg-gray-50"
              >
                <Text variant="ui-label" className="text-black!">
                  {t(getWasteTypeTranslationKey(type))}
                </Text>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <QrScannerDialog
        open={qrScannerOpen}
        onClose={() => setQrScannerOpen(false)}
        onScan={handleQrScan}
      />
    </>
  )
}

function QrScannerDialog({ open, onClose, onScan }: QrScannerDialogProps) {
  const { t } = useTranslation(['households', 'common'])
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const [isScanning, setIsScanning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      if (scannerRef.current && isScanning) {
        scannerRef.current
          .stop()
          .then(() => {
            scannerRef.current?.clear()
            scannerRef.current = null
          })
          .catch((err) => {
            console.error('Error stopping scanner:', err)
          })
        setIsScanning(false)
      }
      setError(null)
      return
    }

    const scannerId = 'qr-reader'
    const timer = setTimeout(() => {
      const element = document.getElementById(scannerId)
      if (!element) {
        setError(t('households:scannerInitFailed'))
        return
      }

      if (!scannerRef.current) {
        scannerRef.current = new Html5Qrcode(scannerId)
      }

      const qrCodeSuccessCallback = (decodedText: string) => {
        onScan(decodedText)
        handleClose()
      }

      const config = {
        fps: 10,
        qrbox: { width: 250, height: 250 },
        aspectRatio: 1.0,
      }

      if (!isScanning && scannerRef.current) {
        scannerRef.current
          .start(
            { facingMode: 'environment' },
            config,
            qrCodeSuccessCallback,
            undefined,
          )
          .then(() => {
            setIsScanning(true)
            setError(null)
          })
          .catch((err) => {
            console.error('Error starting scanner:', err)
            setError(t('households:cameraAccessFailed'))
          })
      }
    }, 100)

    return () => {
      clearTimeout(timer)
    }
  }, [open, onScan, isScanning])

  const handleClose = () => {
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className="p-0 w-screen max-md:h-dvh max-md:max-w-none sm:max-w-none md:max-w-[500px] overflow-hidden max-md:rounded-none flex flex-col gap-0"
        aria-description="QR code scanner dialog"
        aria-describedby={undefined}
      >
        <div className="border-b w-full flex justify-center items-center py-3 sticky top-0 z-10 bg-white">
          <button onClick={handleClose} className="absolute left-4">
            <Text variant="ui-label" className="text-[#191919]!">
              {t('common:cancel')}
            </Text>
          </button>
          <DialogTitle>

            {t('households:scanQRCode')}

          </DialogTitle>
        </div>

        <div className="flex flex-col p-6 gap-4">
          {error ? (
            <div className="text-center py-8">
              <Text className="text-red-600 mb-4">{error}</Text>
              <Button onClick={handleClose}>{t('common:close')}</Button>
            </div>
          ) : (
            <>
              <Text className="text-center text-grey">
                {t('households:positionQRCode')}
              </Text>
              <div
                id="qr-reader"
                className="w-full rounded-md overflow-hidden"
              />
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}