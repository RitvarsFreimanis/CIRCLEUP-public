import { useQuery } from '@tanstack/react-query'

import type { ContentBlock, ContentMediaBlockType, IleResource } from '@/types/content'

import { amplifyClient } from '@/utils/amplifyClient'
import { listAll, throwIfErrors } from '@/utils/amplifyUtils'
import { AMPLIFY_LIST_LIMIT } from '@/constants/amplify'
import { safeJsonParse } from '@/utils/utils'

function processContentItem(type: ContentMediaBlockType, item: any) {
  const processed = { ...item }

  if (type === 'article') {
    if (item.mediaBlocks) {
      processed.mediaBlocks = safeJsonParse(item.mediaBlocks)
    }

    if (item.content) {
      processed.content = safeJsonParse(item.content)
    }
  } else if (type === 'quiz' && item.questions) {
    const rawQuestions = safeJsonParse(item.questions, [])

    processed.questions = Array.isArray(rawQuestions)
      ? rawQuestions.map((q: any) => ({
        ...q,
        answers: safeJsonParse(q.answers, []),
      }))
      : []
  } else if (type === 'task' && item.steps) {
    const rawSteps = safeJsonParse(item.steps, [])

    processed.steps = Array.isArray(rawSteps)
      ? rawSteps.map((step: any) => {
        const s = { ...step }

        if (typeof s.submission === 'string') {
          s.submission = safeJsonParse(s.submission, {})
        }

        if (s.submission) {
          if (s.submission.button_text && !s.submission.buttonText) {
            s.submission.buttonText = s.submission.button_text
          }

          if (typeof s.submission.options === 'string') {
            s.submission.options = safeJsonParse(s.submission.options, [])
          }

          if (Array.isArray(s.submission.options)) {
            s.submission.options = s.submission.options.map((opt: any) => ({
              ...opt,
              checkboxText: opt.checkboxText || opt.checkbox_text,
            }))
          }
        }

        return s
      })
      : []
  } else if (type === 'narrative' && item.stages) {
    processed.stages = safeJsonParse(item.stages)
  } else if (type === 'stage_diagnostic') {
    if (item.questions) {
      const rawQuestions = safeJsonParse(item.questions, [])

      processed.questions = Array.isArray(rawQuestions)
        ? rawQuestions.map((q: any) => ({
          ...q,
          answers: safeJsonParse(q.answers, []),
        }))
        : []
    }

    if (item.infoSteps) {
      processed.infoSteps = safeJsonParse<Array<string>>(item.infoSteps, [])
    }
  } else if (type === 'lca') {
    if (item.categoryOptions) {
      processed.categoryOptions = safeJsonParse(item.categoryOptions, [])
    }

    if (item.products) {
      processed.products = safeJsonParse(item.products, [])
    }

    if (item.description) {
      processed.description = safeJsonParse(item.description, item.description)
    }
    if (item.description2) {
      processed.description2 = safeJsonParse(item.description2, item.description2)
    }
  } else if (type === 'ile') {
    // ILE content is already in correct format
  }

  return processed
}

export function useContentByType({
  enabled = true,
  type,
  code,
  country,
}: {
  enabled?: boolean
  type: ContentMediaBlockType
  code: string
  country: string
}) {
  const modelMap = {
    article: amplifyClient.models.ContentArticle,
    quiz: amplifyClient.models.ContentQuiz,
    task: amplifyClient.models.ContentTask,
    narrative: amplifyClient.models.ContentNarrative,
    stage_diagnostic: amplifyClient.models.ContentDiagnosticQuiz,
    lca: amplifyClient.models.ContentLca,
    ile: amplifyClient.models.ContentIle,
  }

  const contentQuery = useQuery({
    queryKey: ['content', type, code, country],
    queryFn: async () => {
      const model = modelMap[type]
      const { data, errors } = await model.get({ code, country })

      throwIfErrors(errors)

      if (data) {
        const processedData = processContentItem(type, data)

        return {
          id: data.id,
          country: data.country,
          code: data.code,
          block_data: {
            type,
            data: processedData,
          } as any,
        } as ContentBlock
      }

      return null
    },
    enabled,
    staleTime: 60 * 1000,
  })

  return {
    ...contentQuery,
  }
}

export function useContentIleList({
  enabled = true,
  country,
}: {
  enabled?: boolean
  country: string
}) {
  const contentQuery = useQuery({
    queryKey: ['content', 'ile', 'list', country],
    queryFn: () =>
      listAll<IleResource>(amplifyClient.models.ContentIle.list, {
        filter: {
          country: { eq: country },
          includeInResources: { eq: true },
        },
        limit: 250,
      }),
    enabled,
    staleTime: 60 * 1000,
  })

  return {
    ...contentQuery,
  }
}

export function useArticlesByChallenge({
  enabled = true,
  challengeId,
  country,
}: {
  enabled?: boolean
  challengeId: string
  country: string
}) {
  const contentQuery = useQuery({
    queryKey: ['content', 'articles', 'challenge', challengeId, country],
    queryFn: async () => {
      const { data: challenge, errors: challengeErrors } =
        await amplifyClient.models.Challenge.get({ id: challengeId })

      if (challengeErrors || !challenge) {
        throw new Error(challengeErrors?.[0]?.message || 'Challenge not found')
      }

      const { data: nodes, errors: nodeErrors } =
        await amplifyClient.models.ChallengeNode.listChallengeNodeByChallengeId(
          { challengeId },
          { filter: { type: { eq: 'article' } } },
        )

      throwIfErrors(nodeErrors)

      const articles = await Promise.all(
        nodes.map(async (node) => {
          if (!node.contentCode) return null

          const { data, errors } =
            await amplifyClient.models.ContentArticle.get({
              code: node.contentCode,
              country,
            })

          if (errors || !data) {
            return null
          }

          return processContentItem('article', data)
        }),
      )

      const filteredArticles = articles.filter(
        (article) => article !== null && article.includeInResources,
      )

      return {
        challenge,
        articles: filteredArticles,
      }
    },
    enabled,
    staleTime: 60 * 1000,
  })

  return {
    ...contentQuery,
  }
}

export function useLcaContentByCategory({
  enabled = true,
  category,
  country,
}: {
  enabled?: boolean
  category: string
  country: string
}) {
  const contentQuery = useQuery({
    queryKey: ['content', 'lca', 'category', category, country],
    queryFn: async () => {
      const { data, errors } = await amplifyClient.models.ContentLca.list({
        filter: {
          domain: { eq: category },
          country: { eq: country },
        },
        limit: AMPLIFY_LIST_LIMIT,
      })

      throwIfErrors(errors)

      if (data.length === 0) {
        return null
      }

      const lcaContent = data[0]
      const processedData = processContentItem('lca', lcaContent)

      return {
        id: lcaContent.id,
        country: lcaContent.country,
        code: lcaContent.code,
        block_data: {
          type: 'lca' as const,
          data: processedData,
        },
      } as ContentBlock
    },
    enabled,
    staleTime: 60 * 1000,
  })

  return {
    ...contentQuery,
  }
}
