export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function errorDetail(body: unknown): string | null {
  if (!body || typeof body !== 'object' || !('detail' in body)) return null
  if (typeof body.detail === 'string') return body.detail
  if (Array.isArray(body.detail)) {
    return body.detail
      .map((item: { msg?: string }) => item.msg)
      .filter(Boolean)
      .join('. ')
  }
  return null
}

export type Query = Record<string, string | number | boolean | null | undefined>

export function query(params: Query = {}): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

export async function request<Result>(
  path: string,
  options: RequestInit = {},
  accessToken?: string,
): Promise<Result> {
  const headers = new Headers(options.headers)
  if (options.method && options.method !== 'GET') headers.set('X-CSRF-Protection', '1')
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)

  let response: Response
  try {
    response = await fetch(path, {
      ...options,
      credentials: 'include',
      cache: 'no-store',
      headers,
      signal: AbortSignal.timeout(20000),
    })
  } catch {
    throw new ApiError('Unable to reach the server. Please try again.', 0)
  }

  if (response.status === 204) return undefined as Result
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(errorDetail(body) || 'Request failed.', response.status)
  }
  if (body === null) throw new ApiError('The server returned an unexpected response.', 502)
  return body as Result
}
