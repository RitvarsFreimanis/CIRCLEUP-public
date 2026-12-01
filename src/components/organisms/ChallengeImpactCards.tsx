import { HabitChallengeSlots } from './HabitChallengeSlots'
import { ChallengeLcaHelp } from '@/components/organisms/ChallengeLcaHelp'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Leaf, Sprout, ClipboardList } from 'lucide-react'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'
import { useChallengeLcaTasks } from '@/hooks/useChallengeLcaTasks'
import { useLcaEntriesByChallenge } from '@/hooks/useLca'
import { useChallengeHabit } from '@/hooks/useChallengeProgress'
import { taskLcaRows } from '@/utils/taskLcaStatus'
import { openChallengeLca } from '@/utils/lcaDialog'
import { Text } from '@/components/atoms/Text'
import { Button } from '@/components/atoms/Button'

export function ChallengeImpactCards({
  challengeId: id,
}: {
  challengeId: string
}) {
  const { t, i18n } = useTranslation(['experience', 'profile', 'common'])
  const {
    userChallengeData: state,
    country,
    outstandingLcaRequests: pending,
  } = useChallengeRouteData()
  const tasks = useChallengeLcaTasks(
    state.userId,
    id,
    country,
    state.deferredLcaRequests,
    state.lcaShownForNodes,
  )
  const impact = useLcaEntriesByChallenge(state.userId, id, country)
  const habit = useChallengeHabit({ userId: state.userId, challengeId: id })
  const rows = taskLcaRows(tasks.data || [], pending, state.lcaShownForNodes)
  const entries = impact.data?.entries || []
  const reports = impact.data?.reports || []
  const legacy = entries.filter(
    (entry) => !entry.sourceCheckInId && !entry.sourceRequestId,
  )
  const number = (value: number) =>
    new Intl.NumberFormat(i18n.resolvedLanguage, {
      maximumFractionDigits: 2,
    }).format(value)
  const sum = (values: any[]) =>
    values.reduce((total, entry) => total + (entry.co2 || 0), 0)
  const tutorial = rows.find((row) => row.tutorial)
  const habitEntries = entries.filter((entry) => entry.sourceCheckInId)
  const card = (
    key: string,
    title: string,
    items: any[],
    status: string,
    action: () => void,
    isHabit = false,
    note?: string,
  ) => (
    <article
      key={key}
      className="flex flex-col rounded-3xl border border-gray-100 bg-white p-5 shadow-sm md:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-primary">
          {isHabit ? (
            <Sprout className="size-5" />
          ) : (
            <ClipboardList className="size-5" />
          )}
        </span>
        <div className="min-w-0">
          <Text as="h2" variant="ui-label" className="font-semibold text-black">
            {title}
          </Text>
          <Text as="p" variant="small" className="mt-1 leading-relaxed">
            {status}
          </Text>
        </div>
      </div>
      <Text as="p" className="my-5 text-3xl font-bold text-primary">
        {number(sum(items))}
        <Text as="span" variant="small" className="ml-2 text-primary">
          kg CO₂
        </Text>
      </Text>
      {!!items.length && (
        <Text variant="small" className="mb-4 leading-relaxed">
          {[...new Set(items.map((entry) => entry.waste_type))]
            .slice(0, 3)
            .join(', ')}
          {items.length > 3 ? '…' : ''}
        </Text>
      )}
      {note && (
        <Text variant="small" className="mb-4 leading-relaxed">
          {note}
        </Text>
      )}
      <Button
        type="button"
        variant="secondary"
        className="mt-auto w-full"
        onClick={action}
      >
        {t(
          items.length
            ? 'experience:habitSavings.review'
            : 'experience:habitSavings.record',
        )}
      </Button>
    </article>
  )
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 pb-28 md:p-6">
      <Link
        to="/challenges/$id/dashboard"
        params={{ id }}
        className="inline-block rounded-xl border px-4 py-3 text-sm text-primary"
      >
        {t('experience:taskLca.backToChallenge')}
      </Link>
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <Text as="h1" variant="h3-mobile" className="text-black">
              {t('profile:yourWasteReduction')}
            </Text>
            <Text as="p" variant="small" className="mt-2 leading-relaxed">
              {t('experience:unifiedLca.overview')}
            </Text>
          </div>
          <ChallengeLcaHelp content={impact.data?.lcaContent} />
        </div>
      </div>
      {(tasks.isPending || impact.isPending) && (
        <Text role="status">{t('common:loading')}</Text>
      )}
      {(tasks.isError || impact.isError) && (
        <div role="alert">
          <Text>{t('experience:taskLca.loadFailed')}</Text>
          <Button
            type="button"
            onClick={() => {
              void tasks.refetch()
              void impact.refetch()
            }}
          >
            {t('common:retry')}
          </Button>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {rows
          .filter((row) => !row.tutorial)
          .map((row) => {
            const items = entries.filter(
              (entry) =>
                !entry.sourceCheckInId &&
                row.aliases.includes(entry.sourceRequestId || ''),
            )
            return card(
              row.key,
              row.title,
              items,
              t(`experience:taskLca.status.${row.status}`),
              () =>
                openChallengeLca({
                  challengeId: id,
                  task: row,
                  requestId: row.requests[0]?.id || row.aliases[0],
                }),
            )
          })}
        {state.selectedHabitId &&
          (!state.lcaFinalizedAt || !!state.habitSlots) && (
            <HabitChallengeSlots challengeId={id} />
          )}
        {rows
          .filter(
            (row) =>
              row.tutorial && !!state.lcaFinalizedAt && !state.habitSlots,
          )
          .map((row) => {
            const selected = reports.filter(
              (report) =>
                report.habitShared ||
                report.requestIds?.some((id) => row.aliases.includes(id)),
            )
            const eventIds = new Set(selected.map((report) => report.id))
            const items = habitEntries.filter((entry) =>
              eventIds.has(entry.sourceCheckInId),
            )
            return card(
              row.key,
              row.title,
              items,
              t(
                !selected.length
                  ? 'experience:unifiedLca.habitNotDone'
                  : selected.some((report) => report.status === 'UNREPORTED')
                    ? 'experience:unifiedLca.needLca'
                    : 'experience:unifiedLca.habitRecorded',
              ),
              () =>
                openChallengeLca({
                  challengeId: id,
                  requestId: row.requests[0]?.id || row.aliases[0],
                  task: row,
                }),
              true,
              habit.data?.title,
            )
          })}
        {!tutorial &&
          state.selectedHabitId &&
          state.lcaFinalizedAt &&
          !state.habitSlots && (
            <article className="rounded-3xl border bg-white p-5">
              <Text variant="ui-label">{habit.data?.title}</Text>
              <Link
                to="/resources/habits/{-$challengeId}"
                params={{ challengeId: id }}
                className="text-sm font-semibold text-primary underline"
              >
                {t('experience:unifiedLca.openHabit')}
              </Link>
            </article>
          )}
        {legacy.length > 0 &&
          card(
            'legacy',
            t('experience:unifiedLca.otherSavings'),
            legacy,
            t('experience:unifiedLca.legacyNote'),
            () => openChallengeLca({ challengeId: id, general: true }),
          )}
        {pending
          .filter(
            (request) => !rows.some((row) => row.aliases.includes(request.id)),
          )
          .map((request) =>
            card(
              request.id,
              t(
                request.context === 'completion'
                  ? 'experience:taskLca.finalReflection'
                  : 'experience:taskLca.unavailableTask',
              ),
              [],
              t('experience:taskLca.status.pending'),
              () =>
                openChallengeLca({ challengeId: id, requestId: request.id }),
            ),
          )}
      </div>
      {!impact.isError && !impact.isPending && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#294e3d] p-5 text-white">
          <Text
            variant="ui-label"
            className="flex items-center gap-2 text-white"
          >
            <Leaf className="size-5" />
            {t('profile:totalCo2Reduced')}
          </Text>
          <Text className="text-3xl font-bold text-white">
            {number(sum(entries))} kg CO₂
          </Text>
        </div>
      )}
      {pending.some(
        (request) =>
          request.context === 'completion' &&
          rows.some((row) => row.aliases.includes(request.id)),
      ) && (
        <Button
          type="button"
          onClick={() =>
            openChallengeLca({
              challengeId: id,
              requestId: pending.find(
                (request) => request.context === 'completion',
              )?.id,
            })
          }
        >
          {t('experience:unifiedLca.confirmReview')}
        </Button>
      )}
    </div>
  )
}
