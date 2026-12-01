import { Link } from '@tanstack/react-router'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Schema } from 'amplify/data/resource'
import type { TimeRange } from '@/types/smartbin'
import { useSmartbins, useSmartbinMetrics } from '@/hooks/useSmartbin'
import { sortSmartBinMetrics } from '@/utils/profileDashboard'
import { translateCategory } from '@/utils/categoryTranslation'

type Bin = Pick<Schema['SmartBin']['type'], 'id' | 'name' | 'category' | 'householdId'>

export function ProfileSmartBins({ householdId, loadingProfile = false }: { householdId?: string | null; loadingProfile?: boolean }) {
  const { t } = useTranslation(['profile', 'households'])
  const query = useSmartbins({ filter: { householdId: householdId || undefined }, enabled: !!householdId })
  const bins: Bin[] = (Array.isArray(query.data) ? query.data : []).filter(bin => bin.householdId === householdId)
  const [selectedId, setSelectedId] = useState<string>()
  const touch = useRef<{ x: number; y: number } | null>(null)
  const selected = bins.find(bin => bin.id === selectedId) || bins[0]
  const index = selected ? bins.findIndex(bin => bin.id === selected.id) : 0
  const move = (offset: number) => {
    const next = bins[index + offset]
    if (next) setSelectedId(next.id)
  }
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm md:p-6" aria-labelledby="profile-smartbins">
      <div className="flex items-center justify-between gap-3">
        <h2 id="profile-smartbins" className="text-lg font-bold text-black">SmartBin</h2>
        <Link to="/profile/smartbin" className="text-xs font-semibold text-primary">{t('profile:dashboard.manageBins', { defaultValue: 'Manage SmartBins' })} →</Link>
      </div>
      {loadingProfile || query.isLoading ? <p role="status" className="py-6 text-sm text-gray-500">{t('profile:dashboard.loading', { defaultValue: 'Loading…' })}</p>
        : query.isError ? <button type="button" onClick={() => void query.refetch()} className="mt-3 text-sm text-amber-700">{t('profile:dashboard.binsFailed', { defaultValue: 'Could not load SmartBins. Tap to retry.' })}</button>
        : !selected ? <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-gray-50 p-4">
          <p className="min-w-0 flex-1 text-sm text-gray-500">{t('households:youHaveNoSmartBin')}</p>
          <Link to={householdId ? '/profile/smartbin' : '/profile/invites'}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-white">
            <Plus className="size-4" />{householdId ? t('households:addSmartBin') : t('profile:dashboard.createHousehold', { defaultValue: 'Create household' })}
          </Link>
        </div> : <div className="mt-3" style={{ touchAction: 'pan-y' }}
          onTouchStart={event => { const point = event.touches[0]; if (point) touch.current = { x: point.clientX, y: point.clientY } }}
          onTouchEnd={event => {
            const point = event.changedTouches[0]
            if (touch.current && point) {
              const dx = point.clientX - touch.current.x, dy = point.clientY - touch.current.y
              if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1)
            }
            touch.current = null
          }} onTouchCancel={() => { touch.current = null }}>
          <div className="mb-3 flex items-center gap-2">
            {bins.length > 1 && <button type="button" disabled={index === 0} onClick={() => move(-1)} aria-label={t('profile:dashboard.previousBin', { defaultValue: 'Previous SmartBin' })} className="rounded-full border p-2 disabled:opacity-30"><ChevronLeft className="size-4" /></button>}
            <div className="min-w-0 flex-1 text-center">
              <p className="font-semibold text-black">{selected.name}</p>
              <p className="text-xs text-gray-500">{selected.category ? t(translateCategory(selected.category)) : ''}{bins.length > 1 ? ` · ${index + 1}/${bins.length}` : ''}</p>
            </div>
            {bins.length > 1 && <button type="button" disabled={index === bins.length - 1} onClick={() => move(1)} aria-label={t('profile:dashboard.nextBin', { defaultValue: 'Next SmartBin' })} className="rounded-full border p-2 disabled:opacity-30"><ChevronRight className="size-4" /></button>}
          </div>
          <SmartBinPreviewChart key={selected.id} binId={selected.id} />
        </div>}
    </section>
  )
}

function SmartBinPreviewChart({ binId }: { binId: string }) {
  const { t } = useTranslation(['households', 'profile'])
  const [timeRange, setTimeRange] = useState<TimeRange>('daily')
  const { data = [], isLoading, isError } = useSmartbinMetrics(binId, timeRange)
  const rows = useMemo(() => sortSmartBinMetrics(data, timeRange), [data, timeRange])
  return (
    <>
      <div className="mb-3 flex rounded-xl bg-gray-100 p-1">
        {(['daily', 'weekly', 'monthly'] as const).map(range => <button key={range} type="button" aria-pressed={range === timeRange}
          onClick={() => setTimeRange(range)} className={`flex-1 rounded-lg py-2 text-xs font-semibold ${range === timeRange ? 'bg-white text-primary shadow-sm' : 'text-gray-500'}`}>{t(`households:${range}`)}</button>)}
      </div>
      <div className="h-64 min-w-0 rounded-xl border border-gray-100 px-1 pt-3">
        {isLoading || isError || rows.length === 0 ? <p role={isError ? 'alert' : 'status'} className="flex h-full items-center justify-center px-4 text-center text-sm text-gray-500">
          {isLoading ? t('households:loadingChart') : isError ? t('households:failedLoadChart') : t('households:noChartData')}
        </p> : <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 4, right: 10, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
            <XAxis dataKey="date" tick={{ fontSize: 10 }} angle={-35} textAnchor="end" height={55} />
            <YAxis tick={{ fontSize: 10 }} unit=" kg" width={65} />
            <Tooltip formatter={(value: unknown) => [`${(typeof value === 'number' ? value : 0).toFixed(2)} kg`, t('profile:dashboard.weight', { defaultValue: 'Weight' })]} />
            <Bar dataKey="weight" fill="#057971" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>}
      </div>
    </>
  )
}
