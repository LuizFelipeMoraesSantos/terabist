import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/api-helpers'
import { backendFetch } from '@/lib/backend'

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request.headers)
  if (!user) return NextResponse.json({ error: 'É necessário entrar na conta.' }, { status: 401 })

  const { status, data } = await backendFetch(`/api/library?user_id=${encodeURIComponent(user.id)}`)
  return NextResponse.json(data, { status })
}
