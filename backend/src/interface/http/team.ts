import { randomBytes } from 'node:crypto'
import { Hono } from 'hono'
import { createMiddleware } from 'hono/factory'
import { zValidator } from '@hono/zod-validator'
import { createClerkClient } from '@clerk/backend'
import { z } from 'zod'
import { env } from '../../config/env'
import { sendInvitation } from '../../infrastructure/mailer'
import { anonymizeUser, docRepo, inviteRepo, memberRepo, profileRepo, projectRepo, userRepo, workspaceRepo } from '../../infrastructure/repositories'
import { idParam, ownProject } from './access'
import type { WorkspaceEnv } from './middleware/workspace'

const clerk = createClerkClient({ secretKey: env.CLERK_SECRET_KEY })
const notFound = (c: { json: (b: unknown, s: 404) => Response }) => c.json({ error: 'Not found' }, 404)
const INVITE_TTL_MS = 7 * 24 * 3600 * 1000

// --- public (no Clerk session): the invitee has no account yet
export const publicInvites = new Hono()

publicInvites.get('/invitations/:code', async (c) => {
  const inv = await inviteRepo.byCode(c.req.param('code'))
  if (!inv || inv.status !== 'pending' || inv.expiresAt < new Date()) return c.json({ error: 'Invitation is invalid or expired' }, 404)
  // An existing account must sign in and accept; a new one creates its account on the accept form.
  const existingAccount = (await clerk.users.getUserList({ emailAddress: [inv.email] })).totalCount > 0
  return c.json({ email: inv.email, workspaceName: inv.workspaceName, existingAccount })
})

publicInvites.post(
  '/invitations/:code/accept',
  zValidator('json', z.object({ password: z.string().min(8).max(128), name: z.string().trim().min(1).max(255) })),
  async (c) => {
    const inv = await inviteRepo.byCode(c.req.param('code'))
    if (!inv || inv.status !== 'pending' || inv.expiresAt < new Date()) return c.json({ error: 'Invitation is invalid or expired' }, 404)
    const { password, name } = c.req.valid('json')

    const existing = await clerk.users.getUserList({ emailAddress: [inv.email] })
    if (existing.totalCount > 0) return c.json({ error: 'An account with this email already exists. Sign in instead.' }, 409)

    // The invite code was delivered to this address, so the email counts as verified.
    const cu = await clerk.users.createUser({ emailAddress: [inv.email], password, firstName: name })
    const user = await userRepo.upsert({ clerkUserId: cu.id, email: inv.email, name, avatarUrl: cu.imageUrl })
    await inviteRepo.accept(inv, user.id)
    // One-time sign-in ticket so the invitee lands signed in without retyping the password.
    const { token } = await clerk.signInTokens.createSignInToken({ userId: cu.id, expiresInSeconds: 300 })
    return c.json({ ticket: token }, 201)
  },
)

// --- authenticated, in a workspace
export const team = new Hono<WorkspaceEnv>()

const requireAdmin = createMiddleware<WorkspaceEnv>(async (c, next) => {
  if (c.get('workspace').role !== 'admin') return c.json({ error: 'Admins only' }, 403)
  await next()
})

// Workspace settings (admins only). The icon is a link to an image, nothing is uploaded; https only so nothing mixed or scripted is embedded.
const iconUrl = z.string().trim().max(512).refine((u) => { try { return new URL(u).protocol === 'https:' } catch { return false } }, 'Icon must be an https:// image link')
team.patch(
  '/workspaces/current',
  requireAdmin,
  zValidator('json', z.object({
    name: z.string().trim().min(1).max(255),
    description: z.string().trim().max(1000),
    size: z.enum(['1-10', '10-100', '100+']),
    type: z.enum(['crm', 'productivity', 'finance', 'ai_automation']),
    iconUrl: iconUrl.or(z.literal('')), // empty = back to the default icon
  }).partial()),
  async (c) => {
    const ws = c.get('workspace')
    const { iconUrl: icon, description, ...rest } = c.req.valid('json')
    await workspaceRepo.update(ws.id, { ...rest, ...(description !== undefined && { description: description || null }), ...(icon !== undefined && { iconUrl: icon || null }) })
    return c.json(await workspaceRepo.membership(c.get('user').id, ws.id))
  },
)

team.get('/workspaces/invitations', requireAdmin, async (c) => c.json(await inviteRepo.pending(c.get('workspace').id)))

team.post('/workspaces/invitations', requireAdmin, zValidator('json', z.object({ email: z.email().max(255), projectIds: z.array(z.number().int().positive()).max(200).optional() })), async (c) => {
  const ws = c.get('workspace')
  const { projectIds } = c.req.valid('json') // omitted = all projects
  const email = c.req.valid('json').email.toLowerCase()
  if (projectIds) {
    const own = new Set((await projectRepo.list(ws.id)).map((p) => p.id))
    if (!projectIds.length || !projectIds.every((id) => own.has(id))) return c.json({ error: 'Choose at least one project from this workspace' }, 400)
  }
  if ((await workspaceRepo.members(ws.id)).some((m) => m.email.toLowerCase() === email)) return c.json({ error: 'Already a member' }, 409)
  const code = randomBytes(24).toString('base64url')
  await inviteRepo.create({ workspaceId: ws.id, email, code, expiresAt: new Date(Date.now() + INVITE_TTL_MS), invitedBy: c.get('user').id }, projectIds ?? null)
  await sendInvitation(email, ws.name, `${env.APP_URL}/invitation/accept/${code}?email=${encodeURIComponent(email)}`)
  return c.body(null, 201)
})

team.delete('/workspaces/invitations/:id', requireAdmin, async (c) => {
  await inviteRepo.revoke(idParam(c.req.param('id')), c.get('workspace').id)
  return c.body(null, 204)
})

// Own role is locked so the workspace can never end up without an admin.
team.patch('/workspaces/members/:userId', requireAdmin, zValidator('json', z.object({ role: z.enum(['admin', 'member']) })), async (c) => {
  const userId = idParam(c.req.param('userId'))
  if (userId === c.get('user').id) return c.json({ error: 'You cannot change your own role' }, 400)
  if (!(await workspaceRepo.members(c.get('workspace').id)).some((m) => m.id === userId)) return notFound(c)
  await memberRepo.setRole(c.get('workspace').id, userId, c.req.valid('json').role)
  return c.body(null, 204)
})

team.delete('/workspaces/members/:userId', requireAdmin, async (c) => {
  const userId = idParam(c.req.param('userId'))
  if (userId === c.get('user').id) return c.json({ error: 'You cannot remove yourself' }, 400)
  if (!(await workspaceRepo.members(c.get('workspace').id)).some((m) => m.id === userId)) return notFound(c)
  await memberRepo.remove(c.get('workspace').id, userId)
  return c.body(null, 204)
})

// --- profile
team.get('/me', (c) => {
  const { id, name, email, avatarUrl, emailNotifications } = c.get('user')
  return c.json({ id, name, email, avatarUrl, emailNotifications, role: c.get('workspace').role })
})

team.patch('/me/notifications', zValidator('json', z.object({ emailNotifications: z.boolean() })), async (c) => {
  const { emailNotifications } = c.req.valid('json')
  await profileRepo.setEmailNotifications(c.get('user').id, emailNotifications)
  return c.json({ emailNotifications })
})

team.patch('/me/profile', zValidator('json', z.object({ name: z.string().trim().min(1).max(255) })), async (c) => {
  const { name } = c.req.valid('json')
  const user = c.get('user')
  await clerk.users.updateUser(user.clerkUserId, { firstName: name, lastName: '' })
  await profileRepo.setName(user.id, name)
  return c.json({ name })
})

team.post('/me/avatar', async (c) => {
  const file = (await c.req.parseBody()).file
  if (!(file instanceof File) || !file.type.startsWith('image/')) return c.json({ error: 'An image file is required' }, 400)
  if (file.size > 2 * 1024 * 1024) return c.json({ error: 'Image must be under 2MB' }, 400)
  const user = c.get('user')
  const updated = await clerk.users.updateUserProfileImage(user.clerkUserId, { file })
  await profileRepo.setAvatar(user.id, updated.imageUrl)
  return c.json({ avatarUrl: updated.imageUrl })
})

team.delete('/me', async (c) => {
  const user = c.get('user')
  // No admin transfer yet, so an admin with teammates in any of their workspaces would orphan it.
  for (const w of await workspaceRepo.forUser(user.id)) {
    if (w.role === 'admin' && (await workspaceRepo.members(w.id)).length > 1) {
      return c.json({ error: `Remove the other members of "${w.name}" before deleting your account` }, 409)
    }
  }
  await clerk.users.deleteUser(user.clerkUserId)
  await anonymizeUser(user.id)
  return c.body(null, 204)
})

// --- project documents (wiki). content = JSON string of {type:'doc', blocks:[...BlockNote blocks]}.
const docBody = z.object({
  title: z.string().trim().min(1).max(255),
  content: z
    .string()
    .max(1_000_000)
    .refine((s) => {
      try {
        return JSON.parse(s)?.type === 'doc'
      } catch {
        return false
      }
    }, 'content must be a document JSON'),
})

async function ownDoc(c: Parameters<typeof ownProject>[0], id: number) {
  const d = await docRepo.get(id)
  return d && (await ownProject(c, d.projectId)) ? d : undefined
}

team.get('/projects/:id/documents', async (c) => {
  const p = await ownProject(c, idParam(c.req.param('id')))
  return p ? c.json(await docRepo.list(p.id)) : notFound(c)
})
team.post('/projects/:id/documents', zValidator('json', docBody), async (c) => {
  const p = await ownProject(c, idParam(c.req.param('id')))
  if (!p) return notFound(c)
  return c.json(await docRepo.create({ ...c.req.valid('json'), projectId: p.id, createdBy: c.get('user').id }), 201)
})
team.get('/documents/:id', async (c) => {
  const d = await ownDoc(c, idParam(c.req.param('id')))
  return d ? c.json(d) : notFound(c)
})
team.patch('/documents/:id', zValidator('json', docBody.partial()), async (c) => {
  const d = await ownDoc(c, idParam(c.req.param('id')))
  return d ? c.json(await docRepo.update(d.id, c.req.valid('json'))) : notFound(c)
})
team.delete('/documents/:id', async (c) => {
  const d = await ownDoc(c, idParam(c.req.param('id')))
  if (!d) return notFound(c)
  await docRepo.remove(d.id)
  return c.body(null, 204)
})
