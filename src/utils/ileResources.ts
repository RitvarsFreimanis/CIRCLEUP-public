import type { JSONContent } from '@tiptap/react'

export const ILE_DOMAINS = ['Food', 'Textile', 'Packaging', 'Electronics'] as const
export type IleDomain = (typeof ILE_DOMAINS)[number]
export type IleFilter = 'All' | 'General' | IleDomain

interface IleDomainSource {
  code?: string | null
  headerTitle?: string | null
  domains?: ReadonlyArray<string | null> | null
}

const domainCodes: Record<IleDomain, RegExp> = {
  Food: /^food$/,
  Textile: /^textiles?$/,
  Packaging: /^pack(?:aging)?$/,
  Electronics: /^ele(?:ctronics?)?$/,
}

const domainWords: Record<IleDomain, RegExp> = {
  Food: /^(?:food|leftovers?|lebensmittel\p{L}*|mat(?:avfall|svinn)?|partik\p{L}*|edien\p{L}*)$/u,
  Textile: /^(?:textiles?|clothes|clothing|textil\p{L}*|kleidung\p{L}*|bekleidung\p{L}*|tekstil\p{L}*|klær|apgerb\p{L}*)$/u,
  Packaging: /^(?:packaging|verpackung\p{L}*|emballasje\p{L}*|iepakojum\p{L}*)$/u,
  Electronics: /^(?:electronic\p{L}*|elektroni\p{L}*|elektrogerat\p{L}*|smartphones?|viedtalrun\p{L}*)$/u,
}

export function getIleDomains(ile: IleDomainSource): IleDomain[] {
  // A saved empty list is a deliberate General assignment.
  const { domains } = ile
  if (domains != null) {
    return ILE_DOMAINS.filter((domain) => domains.includes(domain))
  }

  const code = ile.code?.toLowerCase().split(/[^a-z0-9]+/) ?? []
  const coded = ILE_DOMAINS.filter((domain) =>
    code.some((word) => domainCodes[domain].test(word)),
  )
  if (coded.length) return coded

  const words = ile.headerTitle
    ?.normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .match(/\p{L}+/gu) ?? []
  return ILE_DOMAINS.filter((domain) =>
    words.some((word) => domainWords[domain].test(word)),
  )
}

export function matchesIleFilter(domains: readonly IleDomain[], filter: IleFilter) {
  if (filter === 'All') return true
  if (filter === 'General') return domains.length === 0
  return domains.includes(filter)
}

export function parseIleIntro(value: unknown): JSONContent | null {
  let content = value
  if (typeof content === 'string') {
    try {
      content = JSON.parse(content)
    } catch {
      return null
    }
  }
  if (typeof content === 'object' && content !== null && 'type' in content && content.type === 'doc') {
    return content as JSONContent
  }
  return null
}
