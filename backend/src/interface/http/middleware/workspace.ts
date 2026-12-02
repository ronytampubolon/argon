import { createMiddleware } from 'hono/factory'
import { userRepo, workspaceRepo } from '../../../infrastructure/repositories'
import type { AuthEnv } from './auth'

type User = NonNullable<Awaited<ReturnType<typeof userRepo.byClerkId>>>
type Workspace = NonNullable<Awaited<ReturnType<typeof workspaceRepo.membership>>>
export type UserEnv = AuthEnv & { Variables: { user: User } }
export type WorkspaceEnv = UserEnv & { Variables: { workspace: Workspace } }

export const requireUser = createMiddleware<UserEnv>(async (c, next) => {
  const user = await userRepo.byClerkId(c.get('clerkUserId'))
  if (!user) return c.json({ error: 'User not synced, call POST /api/auth/sync' }, 409)
  c.set('user', user)
  await next()
})

export const requireWorkspace = createMiddleware<WorkspaceEnv>(async (c, next) => {
  const workspace = await workspaceRepo.membership(c.get('user').id)
  if (!workspace) return c.json({ error: 'No workspace' }, 403)
  c.set('workspace', workspace)
  await next()
})
