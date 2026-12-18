import { NextResponse } from 'next/server'
import { getAuthenticatedUser, isSameOrigin } from '@/lib/api-helpers'
import { backendFetch } from '@/lib/backend'

export async function POST(request: Request, context: { params: Promise<{ loanId: string }> }) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Origem da solicitação inválida.' }, { status: 403 })
  }

  const user = await getAuthenticatedUser(request.headers)
  if (!user) return NextResponse.json({ error: 'É necessário entrar na conta.' }, { status: 401 })

  const { loanId: rawLoanId } = await context.params
  const loanId = Number(rawLoanId)
  if (!Number.isSafeInteger(loanId) || loanId < 1) {
    return NextResponse.json({ error: 'Empréstimo não encontrado.' }, { status: 404 })
  }

  const { status, data } = await backendFetch(`/api/loans/${loanId}/return`, {
    method: 'POST',
    body: JSON.stringify({ userId: user.id }),
  })
  return NextResponse.json(data, { status })
}
