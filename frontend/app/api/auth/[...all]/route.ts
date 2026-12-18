import { toNextJsHandler } from 'better-auth/next-js'
import { auth } from '@/lib/auth'
import { backendFetch } from '@/lib/backend'

const handler = toNextJsHandler(auth)

export const GET = handler.GET

export async function POST(request: Request) {
  const pathname = new URL(request.url).pathname
  const response = await handler.POST(request)

  const isSignUp = pathname.endsWith('/sign-up/email')
  const isSignIn = pathname.endsWith('/sign-in/email')

  if ((isSignUp || isSignIn) && response.ok) {
    const bodyText = await response.text()
    let payload: { user?: { id?: string } } | null = null
    try {
      payload = JSON.parse(bodyText) as { user?: { id?: string } }
    } catch {
      payload = null
    }

    const userId = payload?.user?.id
    if (userId) {
      if (isSignUp) {
        await backendFetch('/api/events/user-registered', {
          method: 'POST',
          body: JSON.stringify({ userId }),
        }).catch(() => undefined)
      }
      await backendFetch('/api/events/user-login', {
        method: 'POST',
        body: JSON.stringify({ userId }),
      }).catch(() => undefined)
    }

    return new Response(bodyText, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    })
  }

  return response
}
