import { redirect } from '@tanstack/react-router'
import { amplifyClient } from '@/utils/amplifyClient'

// Read-only guard: choosing a challenge habit still requires its saved selection node.
export async function ensureChallengeHabitRoute(challengeId: string | undefined, userId: string) {
    if (!challengeId) return
    const result = await amplifyClient.models.UserChallengeData.get({
      userId,
      challengeId,
    })
    if (result.errors?.length) throw new Error(result.errors[0].message)
    if (!result.data) throw redirect({ to: '/challenges' })
    if (result.data.selectedHabitId) return

    const node = await amplifyClient.models.ChallengeNode.get({
      id: result.data.currentNodeId,
    })
    if (node.errors?.length) throw new Error(node.errors[0].message)
    if (node.data?.type !== 'habit_selection') {
      throw redirect({
        to: '/challenges/$id/nodes/start',
        params: { id: challengeId },
      })
    }
}
