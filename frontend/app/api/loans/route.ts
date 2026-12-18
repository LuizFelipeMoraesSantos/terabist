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
  if (!body || typeof body !== 'object' || !('bookId' in body) || !Number.isSafeInteger(body.bookId) || (body.bookId as number) < 1) {
    return NextResponse.json({ error: 'Informe um livro válido.' }, { status: 400 })
  }

  const bookId = body.bookId as number
  const { status, data } = await backendFetch('/api/loans', {
    method: 'POST',
    body: JSON.stringify({ userId: user.id, bookId }),
  })
  return NextResponse.json(data, { status })
}
