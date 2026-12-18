import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { LibraryDashboard } from '@/components/library/library-dashboard'
import { AuthPanel } from '@/components/auth/auth-panel'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  if (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32) {
    return <AuthPanel />
  }

  const { auth: configuredAuth } = await import('@/lib/auth')
  const session = await configuredAuth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/login')

  return <LibraryDashboard userName={session.user.name} userEmail={session.user.email} />
}
