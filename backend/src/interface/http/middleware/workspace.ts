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
  // The web app names the workspace it is showing; anything the user doesn't belong to falls back to their oldest one.
  const wanted = Number(c.req.header('x-workspace-id'))
  const workspace = await workspaceRepo.membership(c.get('user').id, Number.isInteger(wanted) && wanted > 0 ? wanted : undefined)
  if (!workspace) return c.json({ error: 'No workspace' }, 403)
  c.set('workspace', workspace)
  await next()
})
