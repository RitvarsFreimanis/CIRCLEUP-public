import { firstImage, richText } from '@/utils/experience'

export interface JournalArticle {
  code: string
  country: string
  resourceTitle?: string | null
  headerTitle?: string | null
  content?: unknown
}
export interface JournalChallenge {
  id: string
  title: string
  category?: string | null
  startNodeId?: string | null
}
export interface JournalRecord {
  challengeId: string
  currentNodeId: string
  active?: boolean | null
  completedAt?: string | null
}
export interface JournalNode {
  id: string
  challengeId: string
  contentCode: string
  type?: string | null
}
export interface JournalEntry {
  key: string
  code: string
  title: string
  excerpt: string
  minutes: number
  image?: string
  challenges: JournalChallenge[]
  challenge: JournalChallenge
  categories: string[]
  relevance: 'current' | 'active' | 'completed' | 'explore'
}
export function buildJournal(
  articles: JournalArticle[],
  challenges: JournalChallenge[],
  records: JournalRecord[],
  nodes: JournalNode[],
): JournalEntry[] {
  const challengeMap = new Map(challenges.map((c) => [c.id, c]))
  const recordMap = new Map(records.map((r) => [r.challengeId, r]))
  const ranks = { current: 0, active: 1, completed: 2, explore: 3 }
  const relevance = (
    challengeId: string,
    code: string,
  ): JournalEntry['relevance'] => {
    const record = recordMap.get(challengeId)
    if (record?.active)
      return nodes.some(
        (n) =>
          n.id === record.currentNodeId &&
          n.type === 'article' &&
          n.contentCode === code,
      )
        ? 'current'
        : 'active'
    return record?.completedAt ? 'completed' : 'explore'
  }
  return articles
    .flatMap((article) => {
      const relatedIds = [
        ...new Set(
          nodes
            .filter(
              (n) => n.type === 'article' && n.contentCode === article.code,
            )
            .map((n) => n.challengeId),
        ),
      ]
      const related = relatedIds
        .flatMap((id) => {
          const challenge = challengeMap.get(id)
          return challenge ? [challenge] : []
        })
        .sort(
          (a, b) =>
            ranks[relevance(a.id, article.code)] -
              ranks[relevance(b.id, article.code)] ||
            a.title.localeCompare(b.title),
        )
      if (!related.length) return [] // Keep the existing challenge-linked reader URLs.
      const text = richText(article.content)
      return [
        {
          key: `${article.code}:${article.country}`,
          code: article.code,
          title: article.resourceTitle || article.headerTitle || article.code,
          excerpt:
            text.length > 180 ? `${text.slice(0, 177).trimEnd()}…` : text,
          minutes: Math.max(
            1,
            Math.ceil(text.split(/\s+/).filter(Boolean).length / 200),
          ),
          image: firstImage(article.content),
          challenges: related,
          challenge: related[0],
          categories: [
            ...new Set(
              related.map((c) => c.category).filter((v): v is string => !!v),
            ),
          ],
          relevance: relevance(related[0].id, article.code),
        },
      ]
    })
    .sort(
      (a, b) =>
        ranks[a.relevance] - ranks[b.relevance] ||
        a.title.localeCompare(b.title),
    )
}
