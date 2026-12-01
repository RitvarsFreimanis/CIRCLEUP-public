import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime'

import type { Schema } from '../../data/resource'
import { canStartChallenge } from '../../shared/challengeAvailability'

// @ts-ignore
import { env } from '$amplify/env/start-challenge'

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env)
Amplify.configure(resourceConfig, libraryOptions)

const client = generateClient<Schema>()
const models = client.models as any

type ContentFetcher = (node: any, userCountry: string) => Promise<any>

const fetchContentForNode: ContentFetcher = async (node, userCountry) => {
  const contentCode = node.contentCode
  const nodeType = node.type

  const contentModelMap: Record<string, string | null> = {
    narrative: 'ContentNarrative',
    quiz: 'ContentQuiz',
    task: 'ContentTask',
    article: 'ContentArticle',
    diagnostic_quiz: 'ContentDiagnosticQuiz',
    lca: 'ContentLca',
    dashboard: 'ContentDashboard',
    smartbin: null,
    map: null,
    ile: 'ContentIle',
  }

  const modelName = contentModelMap[nodeType]

  if (!modelName) {
    if (nodeType === 'smartbin') {
      return { type: 'smartbin', requiresLCAData: true }
    }

    if (nodeType === 'map') {
      const { data } = await models.Stakeholder.list({
        filter: { country: { eq: userCountry } },
        limit: 10000000,
      })

      return { type: 'map', stakeholders: data }
    }

    return null
  }

  const { data, errors } = await (models as any)[modelName].get({
    filter: {
      code: { eq: contentCode },
      country: { eq: userCountry },
    },
  })

  if (errors || !data || data.length === 0) {
    throw new Error(`Content not found: ${contentCode} for ${userCountry}`)
  }

  const content = data[0]

  if (nodeType === 'quiz') {
    return {
      ...content,
      questions: content.questions.map((q: any) => ({
        ...q,
        answers: q.answers.map((a: any) => ({
          text: a.text,
        })),
      })),
    }
  }

  return content
}

export const handler = async (event: any) => {
  const { challengeId, country, fromArchive } = event.arguments
  const userId = event.identity.sub
  const isAdmin = event.identity.groups?.includes('admin') === true

  try {
    const { data: challenge, errors: challengeErrors } =
      await models.Challenge.get({ id: challengeId })

    if (challengeErrors || !challenge) {
      return {
        success: false,
        error: 'Challenge not found',
        nodeData: null,
        contentData: null,
        stage: null,
      }
    }

    const { data: existing, errors: existingErrors } = await models.UserChallengeData.get({
      userId,
      challengeId,
    })

    if (existingErrors?.length) {
      throw new Error(existingErrors[0].message)
    }

    if (existing && existing.active) {
      return {
        success: true,
        error: 'Challenge already started',
        nodeData: null,
        contentData: null,
        stage: null,
      }
    }

    if (existing) {
      return { success: false, error: 'Challenge was already completed' }
    }

    if (
      !country ||
      challenge.country?.toLowerCase() !== country.toLowerCase() ||
      !canStartChallenge(challenge, { fromArchive: fromArchive === true, isAdmin })
    ) {
      return { success: false, error: 'Challenge is not available to start' }
    }

    const { data: startNode, errors: nodeErrors } =
      await models.ChallengeNode.get({
        id: challenge.startNodeId,
      })

    if (nodeErrors || !startNode) {
      return {
        success: false,
        error: 'Start node not found',
        nodeData: null,
        contentData: null,
        stage: null,
      }
    }

    const startedAt = new Date().toISOString()

    const { errors: createErrors } =
      await models.UserChallengeData.create({
        explicitHabitLinks: true,
        userId,
        challengeId,
        currentNodeId: startNode.id,
        stage: 0,
        active: true,
        quizAttempts: JSON.stringify([]),
        lcaResponses: JSON.stringify([]),
        diagnosticResponses: JSON.stringify([]),
        startedAt,
      })

    if (createErrors?.length) {
      // A concurrent start can create the record after the first lookup.
      const { data: started } = await models.UserChallengeData.get({ userId, challengeId })
      if (started?.active) return { success: true, error: null }

      console.error('Failed to create challenge data:', createErrors)

      return {
        success: false,
        error: createErrors[0]?.message || 'Failed to create challenge data',
        nodeData: null,
        contentData: null,
        stage: null,
      }
    }

    const { data: existingPublicProgress } =
      await models.PublicUserChallengeProgress.get({
        userId,
        challengeId,
      })

    if (existingPublicProgress) {
      await models.PublicUserChallengeProgress.update({
        userId,
        challengeId,
        stage: 0,
        active: true,
        startedAt,
      })
    } else {
      await models.PublicUserChallengeProgress.create({
        userId,
        challengeId,
        stage: 0,
        active: true,
        startedAt,
      })
    }

    return {
      success: true,
      error: null,
    }
  } catch (error) {
    console.error('Start challenge error:', error)

    return {
      success: false,
      error: (error as Error).message || 'Unknown error',
      nodeData: null,
      contentData: null,
      stage: null,
    }
  }
}
