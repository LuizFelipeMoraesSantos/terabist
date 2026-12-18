const DEFAULT_BACKEND_URL = 'http://127.0.0.1:8000'

export function getBackendUrl() {
  return (process.env.BACKEND_URL || DEFAULT_BACKEND_URL).replace(/\/$/, '')
}

export async function backendFetch<T = Record<string, unknown>>(
  path: string,
  init: RequestInit = {},
): Promise<{ status: number; data: T }> {
  const url = `${getBackendUrl()}${path.startsWith('/') ? path : `/${path}`}`
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  try {
    const response = await fetch(url, {
      ...init,
      headers,
      cache: 'no-store',
    })
    const data = (await response.json().catch(() => ({}))) as T
    return { status: response.status, data }
  } catch {
    return {
      status: 502,
      data: { error: 'Não foi possível conectar ao backend Python.' } as T,
    }
  }
}
