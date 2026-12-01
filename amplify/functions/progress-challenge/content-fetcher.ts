export async function fetchContentForNode(
  client: any,
  node: any,
  userCountry: string,
): Promise<any> {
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
    ile: null,
  }

  const modelName = contentModelMap[nodeType]

  if (!modelName) {
    if (nodeType === 'smartbin') {
      return { type: 'smartbin', requiresLCAData: true }
    }
    if (nodeType === 'map') {
      const { data } = await client.models.Stakeholder.list({
        filter: { country: { eq: userCountry } },
        limit: 10000000,
      })
      return { type: 'map', stakeholders: data }
    }
    if (nodeType === 'ile') {
      return { type: 'ile', iframeUrl: contentCode }
    }
    return null
  }

  const { data: content, errors } = await client.models[modelName].get({
    code: contentCode,
    country: userCountry,
  })

  if (errors || !content) {
    throw new Error(`Content not found: ${contentCode} for ${userCountry}`)
  }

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
