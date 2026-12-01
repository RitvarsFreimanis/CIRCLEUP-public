import { safeJsonParse } from '../functions/progress-challenge/utils'

// Both entry points use the configured factors. Never trust CO2 sent by a browser.
export function calculateSavings(content: any, input: unknown) {
  const entries = safeJsonParse<any[]>(input, [])
  if (!Array.isArray(entries) || entries.length > 200)
    throw new Error('Invalid savings entries')
  const products = safeJsonParse<any[]>(content.products, [])
  const categories = safeJsonParse<any[]>(content.categoryOptions, [])
  const ids = new Set<string>()
  return entries.map((entry) => {
    if (
      !entry ||
      typeof entry.id !== 'string' ||
      !entry.id ||
      ids.has(entry.id)
    )
      throw new Error('Invalid or duplicate product ID')
    ids.add(entry.id)
    const product = products.find(
      (p) => p.name === entry.waste_type && p.category === entry.category,
    )
    const category = categories.find((c) => c.category === entry.category)
    if (!product || !category)
      throw new Error(
        'This product is no longer available. Please select it again.',
      )
    if (
      typeof entry.amount !== 'number' ||
      !Number.isFinite(entry.amount) ||
      entry.amount < 0.01 ||
      entry.amount > 1e9
    )
      throw new Error('Enter a valid positive amount')
    const options = entry.options || {}
    if (typeof options !== 'object' || Array.isArray(options))
      throw new Error('Invalid product options')
    for (const group of category.optionGroups || []) {
      if (group.required && !options[group.name])
        throw new Error(`Missing required group: ${group.name}`)
    }
    let bio = false
    for (const [name, value] of Object.entries(options)) {
      const option = (category.options?.[name] || []).find(
        (item: any) => item.name === value,
      )
      if (!option) throw new Error(`Invalid product option: ${name}`)
      if (option.bio === true) bio = true
    }
    const factor = Number(
      bio && product.co2bio != null ? product.co2bio : product.co2,
    )
    if (!Number.isFinite(factor) || factor < 0)
      throw new Error('Invalid configured CO2 factor')
    return {
      id: entry.id,
      category: entry.category,
      waste_type: entry.waste_type,
      options,
      amount: entry.amount,
      unit: product.unit || '',
      co2: factor * entry.amount,
    }
  })
}

export const savingsTotal = (value: unknown): number => {
  const entries = safeJsonParse<any[]>(value, [])
  if (!Array.isArray(entries)) throw new Error('Invalid stored savings')
  return entries.reduce(
    (sum, entry) => sum + (Number.isFinite(entry?.co2) ? entry.co2 : 0),
    0,
  )
}

export const LCA_DOMAINS = [
  'Food',
  'Textile',
  'Packaging',
  'Electronics',
] as const

export function calculateMultiDomainSavings(
  contents: any[],
  input: unknown,
  fallbackDomain: string,
) {
  const entries = safeJsonParse<any[]>(input, [])
  if (!Array.isArray(entries) || entries.length > 200)
    throw new Error('Invalid savings entries')
  const ids = new Set<string>()
  return entries.map((entry) => {
    if (!entry || ids.has(entry.id))
      throw new Error('Invalid or duplicate product ID')
    ids.add(entry.id)
    const domain = entry.domain || fallbackDomain
    const content = contents.find((item) => item.domain === domain)
    if (!LCA_DOMAINS.includes(domain) || !content)
      throw new Error('LCA content is not available for this domain')
    return { ...calculateSavings(content, [entry])[0], domain }
  })
}

export function domainTotals(
  value: unknown,
  fallbackDomain: string,
): Record<string, number> {
  const result: Record<string, number> = {}
  const entries = safeJsonParse<any[]>(value, [])
  if (!Array.isArray(entries)) throw new Error('Invalid stored savings')
  for (const entry of entries) {
    const domain = entry.domain || fallbackDomain
    if (Number.isFinite(entry.co2))
      result[domain] = (result[domain] || 0) + entry.co2
  }
  return result
}
