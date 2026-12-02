import { createMiddleware } from 'hono/factory'
import { verifyToken } from '@clerk/backend'
import { env } from '../../../config/env'

export type AuthEnv = { Variables: { clerkUserId: string } }

// Verifies the Clerk session JWT sent by the Next.js server.
export const requireAuth = createMiddleware<AuthEnv>(async (c, next) => {
  const token = c.req.header('Authorization')?.replace(/^Bearer /, '')
  if (!token) return c.json({ error: 'Unauthorized' }, 401)
  try {
    const { sub } = await verifyToken(token, { secretKey: env.CLERK_SECRET_KEY })
    c.set('clerkUserId', sub)
  } catch {
    return c.json({ error: 'Unauthorized' }, 401)
  }
  await next()
})
