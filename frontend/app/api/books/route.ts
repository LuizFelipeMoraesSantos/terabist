import { NextResponse } from 'next/server'
import { getAuthenticatedUser, isSameOrigin } from '@/lib/api-helpers'
import { backendFetch } from '@/lib/backend'

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Origem da solicitação inválida.' }, { status: 403 })
  }

  const user = await getAuthenticatedUser(request.headers)
  if (!user) return NextResponse.json({ error: 'É necessário entrar na conta.' }, { status: 401 })

  const body: unknown = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || !('title' in body) || typeof body.title !== 'string') {
    return NextResponse.json({ error: 'Informe um título válido.' }, { status: 400 })
  }

  const title = body.title.trim()
  if (!title || title.length > 180) {
    return NextResponse.json({ error: 'O título deve ter entre 1 e 180 caracteres.' }, { status: 400 })
  }

  const { status, data } = await backendFetch('/api/books', {
    method: 'POST',
    body: JSON.stringify({ title }),
  })
  return NextResponse.json(data, { status })
}
