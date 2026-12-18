import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { AuthPanel } from '@/components/auth/auth-panel'

export const dynamic = 'force-dynamic'

export default async function LoginPage() {
  if (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32) {
    return <AuthPanel />
  }

  const { auth: configuredAuth } = await import('@/lib/auth')
  const session = await configuredAuth.api.getSession({ headers: await headers() })
  if (session?.user) redirect('/')
  return <AuthPanel />
}
