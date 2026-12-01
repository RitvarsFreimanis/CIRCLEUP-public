export function throwIfErrors(
  errors: Array<{ message: string }> | undefined | null,
): void {
  if (errors) {
    throw new Error(errors.map((e) => e.message).join(', '))
  }
}

export function buildEqFilter<T extends Record<string, unknown>>(
  filter?: Partial<T>,
  extraFilters?: Record<string, Record<string, unknown>>,
): Record<string, { eq: unknown }> | undefined {
  const result: Record<string, { eq: unknown }> = {}

  if (filter) {
    for (const key in filter) {
      const value = filter[key]
      if (value !== undefined) {
        result[key] = { eq: value }
      }
    }
  }

  if (extraFilters) {
    Object.assign(result, extraFilters)
  }

  return Object.keys(result).length > 0 ? result : undefined
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

export function translateAmplifyError(
  error: unknown,
  t: (key: string, defaultValue?: string) => string,
): string {
  const message = getErrorMessage(error)

  if (
    message.includes('UsernameExistsException') ||
    message.includes('User already exists')
  ) {
    return t('userAlreadyExists', 'An account with this email already exists')
  }

  if (
    message.includes('Password did not conform with policy') ||
    message.includes('symbol characters')
  ) {
    return t(
      'passwordPolicyError',
      'Password must contain uppercase, lowercase, numbers, and symbols',
    )
  }

  if (message.includes('Incorrect username or password')) {
    return t('incorrectCredentials', 'Incorrect username or password')
  }

  return message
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
    throwIfErrors(response.errors)
    allItems.push(...response.data)
    nextToken = response.nextToken ?? undefined
  } while (nextToken)

  return allItems
}
