import { betterAuth } from 'better-auth'
import { pool } from '@/lib/db'

const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build'
const authSecret = process.env.BETTER_AUTH_SECRET
if (!isBuildPhase && (!authSecret || authSecret.length < 10)) {
  throw new Error('BETTER_AUTH_SECRET precisa ser aleatória e ter pelo menos 10 caracteres.')
}

const resolvedBaseURL =
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : process.env.V0_RUNTIME_URL ?? 'http://localhost:3000')

const isHttpsBaseURL = resolvedBaseURL.startsWith('https://')

const trustedOrigins = Array.from(
  new Set(
    [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      resolvedBaseURL,
      process.env.V0_RUNTIME_URL,
      process.env.V0_DEV_APP_URL,
      process.env.V0_BUILD_URL,
      process.env.V0_SANDBOX_URL,
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
      process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : undefined,
    ].filter((origin): origin is string => Boolean(origin)),
  ),
)

export const auth = betterAuth({
  database: pool,
  baseURL: resolvedBaseURL,
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
  },
  trustedOrigins,
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  ...(process.env.NODE_ENV === 'development' && isHttpsBaseURL
    ? {
        advanced: {
          defaultCookieAttributes: {
            sameSite: 'none' as const,
            secure: true,
          },
        },
      }
    : {}),
})
