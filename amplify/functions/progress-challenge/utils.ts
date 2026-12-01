export function safeJsonParse<T>(value: unknown, fallback: T): T {
  if (!value) return fallback
  if (typeof value !== 'string') return value as T

  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

type ListFn<T> = (opts?: Record<string, unknown>) => Promise<{
  data: Array<T>
  errors?: Array<{ message: string }> | null
  nextToken?: string | null
}>

export async function listAll<T>(
  listFn: ListFn<T>,
  opts: Record<string, unknown> = {},
): Promise<Array<T>> {
  const allItems: Array<T> = []
  let nextToken: string | undefined

  do {
    const response = await listFn({
      ...opts,
      ...(nextToken ? { nextToken } : {}),
    })
    if (response.errors?.length)
      throw new Error(response.errors.map((e) => e.message).join(', '))
    allItems.push(...response.data)
    nextToken = response.nextToken ?? undefined
  } while (nextToken)

  return allItems
}
