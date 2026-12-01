import { createFileRoute, Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useChallengeRouteData } from '@/components/organisms/ChallengeRouteData'

export const Route = createFileRoute('/_authed/challenges/$id/dashboard/')({ component: ChallengeContentEntry })
function ChallengeContentEntry() {
  const { id } = Route.useParams()
  const { userChallengeData, readOnly } = useChallengeRouteData()
  const { t } = useTranslation('challenges')
  const waiting = !!userChallengeData.waitingForHabitCompletion
  return <section className="mx-auto max-w-xl rounded-2xl bg-white p-6 shadow-sm">
    <h2 className="text-xl font-bold text-black">{t(waiting ? 'flow.suggest_habit' : readOnly ? 'flow.challengeComplete' : 'flow.resumeTitle')}</h2>
    <p className="mt-3 text-sm text-gray-600">{t(waiting ? 'flow.habitDescription' : readOnly ? 'flow.completeDescription' : 'flow.resumeDescription')}</p>
    {(!readOnly || waiting) && <Link to={waiting ? '/challenges/$id/dashboard/tutorial' : '/challenges/$id/nodes/start'} params={{ id }} preload={false} className="mt-5 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white">{t(waiting ? 'flow.behavior' : 'continue')} →</Link>}
  </section>
}
