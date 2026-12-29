import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { createClerkClient } from '@clerk/backend'
import { z } from 'zod'
import { env } from '../../config/env'
import { weekStats } from '../../application/week-stats'
import { notifications, notifyAssigned, notifyRemovedFromProject, notifyStatus } from './notifications'
import { folderRepo, inviteRepo, projectRepo, taskRepo, userRepo, workspaceRepo } from '../../infrastructure/repositories'
import { taskPriority, taskStatus } from '../../infrastructure/db/schema'
import { idParam, ownProject, seesAllProjects, ownTask, validAssignee } from './access'
import { collab } from './collab'
import { publicInvites, team } from './team'
import { mcpRoutes, tokens } from './mcp'
import { requireAuth, type AuthEnv } from './middleware/auth'
import { requireUser, requireWorkspace, type UserEnv, type WorkspaceEnv } from './middleware/workspace'

const clerk = createClerkClient({ secretKey: env.CLERK_SECRET_KEY })

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const taskFields = {
  title: z.string().trim().min(1).max(255),
  description: z.string().nullish(),
  assigneeId: z.number().int().positive().nullish(),
  priority: z.enum(taskPriority),
  startDate: date.nullish(),
  dueDate: date.nullish(),
  labels: z.array(z.string()).max(20),
}
const createTask = z.object({ ...taskFields, status: z.enum(taskStatus).default('todo') }).partial({ priority: true, labels: true }).required({ title: true })
const updateTask = z.object({ ...taskFields, status: z.enum(taskStatus) }).partial()

// --- /api/auth + workspace creation: need only a verified Clerk user
const base = new Hono<AuthEnv>()
base.post('/auth/sync', async (c) => {
  const u = await clerk.users.getUser(c.get('clerkUserId'))
  const email = u.primaryEmailAddress?.emailAddress ?? u.emailAddresses[0]?.emailAddress
  if (!email) return c.json({ error: 'No email on account' }, 400)
  const user = await userRepo.upsert({
    clerkUserId: u.id,
    email,
    name: [u.firstName, u.lastName].filter(Boolean).join(' ') || null,
    avatarUrl: u.imageUrl,
  })
  return c.json({ user, workspace: (await workspaceRepo.membership(user.id)) ?? null })
})

// --- needs a synced user
const withUser = new Hono<UserEnv>()
withUser.use(requireUser)
const workspaceInput = z.object({
  name: z.string().trim().min(1).max(255),
  description: z.string().trim().max(1000).optional(),
  size: z.enum(['1-10', '10-100', '100+']),
  type: z.enum(['crm', 'productivity', 'finance', 'ai_automation']),
})
withUser.get('/workspaces', async (c) => c.json(await workspaceRepo.forUser(c.get('user').id)))
// Joining an existing workspace: the signed-in account's email must be the one the invitation was sent to.
withUser.post('/invitations/:code/join', async (c) => {
  const user = c.get('user')
  const inv = await inviteRepo.byCode(c.req.param('code'))
  if (!inv || inv.status !== 'pending' || inv.expiresAt < new Date()) return c.json({ error: 'Invitation is invalid or expired' }, 404)
  if (inv.email.toLowerCase() !== user.email.toLowerCase()) return c.json({ error: 'This invitation was sent to a different email address' }, 403)
  if ((await workspaceRepo.forUser(user.id)).some((w) => w.id === inv.workspaceId)) return c.json({ error: 'You are already a member of this workspace' }, 409)
  await inviteRepo.accept(inv, user.id)
  return c.json(await workspaceRepo.membership(user.id, inv.workspaceId), 201)
})
withUser.post('/workspaces', zValidator('json', workspaceInput), async (c) => {
  const user = c.get('user')
  const { name, ...extra } = c.req.valid('json')
  const id = await workspaceRepo.create(name, user.id, { ...extra, description: extra.description || undefined })
  return c.json(await workspaceRepo.membership(user.id, id), 201)
})

// --- needs a workspace
const ws = new Hono<WorkspaceEnv>()
ws.use(requireWorkspace)
ws.get('/workspaces/current', (c) => c.json(c.get('workspace')))
ws.get('/workspaces/members', async (c) => c.json(await workspaceRepo.members(c.get('workspace').id)))

ws.get('/projects', async (c) => {
  const w = c.get('workspace')
  return c.json(seesAllProjects(w) ? await projectRepo.list(w.id) : await projectRepo.listFor(w.id, c.get('user').id))
})
const projectKey = z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9]{1,9}$/, 'Key: 2-10 letters or digits, starting with a letter')
ws.post('/projects', zValidator('json', z.object({ name: z.string().trim().min(1).max(255), description: z.string().optional(), key: projectKey.optional(), folderId: z.number().int().positive().optional() })), async (c) => {
  const { name, description, key, folderId } = c.req.valid('json')
  const wsId = c.get('workspace').id
  if (folderId && (await folderRepo.get(folderId))?.workspaceId !== wsId) return c.json({ error: 'Folder not found' }, 400)
  if (key && (await projectRepo.keyTaken(wsId, key))) return c.json({ error: 'Key already in use' }, 409)
  const id = await projectRepo.create(wsId, c.get('user').id, name, description, key, folderId)
  return c.json(await projectRepo.get(id), 201)
})

// --- folders: two levels at most, admins manage them. Restricted members see only folders that lead to a project they can open.
ws.get('/folders', async (c) => {
  const w = c.get('workspace')
  const all = await folderRepo.list(w.id)
  if (seesAllProjects(w)) return c.json(all)
  const visible = new Set<number>()
  const byId = new Map(all.map((f) => [f.id, f]))
  for (const p of await projectRepo.listFor(w.id, c.get('user').id)) {
    for (let f = p.folderId ? byId.get(p.folderId) : undefined; f; f = f.parentId ? byId.get(f.parentId) : undefined) visible.add(f.id)
  }
  return c.json(all.filter((f) => visible.has(f.id)))
})
ws.post('/folders', zValidator('json', z.object({ name: z.string().trim().min(1).max(255), parentId: z.number().int().positive().nullish() })), async (c) => {
  const denied = adminOnly(c)
  if (denied) return denied
  const w = c.get('workspace')
  const { name, parentId } = c.req.valid('json')
  if (parentId) {
    const parent = await folderRepo.get(parentId)
    if (!parent || parent.workspaceId !== w.id) return c.json({ error: 'Folder not found' }, 400)
    if (parent.parentId !== null) return c.json({ error: 'Folders can only be nested two levels deep' }, 400)
  }
  return c.json(await folderRepo.create(w.id, c.get('user').id, name, parentId ?? null), 201)
})
// Removes the folder, its sub-folders and every project inside them.
ws.delete('/folders/:id', async (c) => {
  const denied = adminOnly(c)
  if (denied) return denied
  const f = await folderRepo.get(idParam(c.req.param('id')))
  if (!f || f.workspaceId !== c.get('workspace').id) return c.json({ error: 'Not found' }, 404)
  await folderRepo.remove(f.id)
  return c.body(null, 204)
})

ws.get('/projects/:id', async (c) => {
  const p = await ownProject(c, idParam(c.req.param('id')))
  return p ? c.json(p) : c.json({ error: 'Not found' }, 404)
})
// Project settings and deletion are admin-only.
const adminOnly = (c: { get: (k: 'workspace') => { role: string }; json: (b: unknown, s: 403) => Response }) =>
  c.get('workspace').role === 'admin' ? undefined : c.json({ error: 'Admins only' }, 403)

ws.patch('/projects/:id', zValidator('json', z.object({ name: z.string().trim().min(1).max(255), key: projectKey, folderId: z.number().int().positive().nullable(), description: z.string().trim().max(5000).nullish() }).partial()), async (c) => {
  const denied = adminOnly(c)
  if (denied) return denied
  const p = await ownProject(c, idParam(c.req.param('id')))
  if (!p) return c.json({ error: 'Not found' }, 404)
  const { name, key, folderId, description } = c.req.valid('json')
  if (folderId && (await folderRepo.get(folderId))?.workspaceId !== p.workspaceId) return c.json({ error: 'Folder not found' }, 400)
  if (key && (await projectRepo.keyTaken(p.workspaceId, key, p.id))) return c.json({ error: 'Key already in use' }, 409)
  await projectRepo.update(p.id, { ...(name !== undefined && { name }), ...(key !== undefined && { key }), ...(folderId !== undefined && { folderId }), ...(description !== undefined && { description: description || null }) })
  return c.json(await projectRepo.get(p.id))
})
ws.delete('/projects/:id', async (c) => {
  const denied = adminOnly(c)
  if (denied) return denied
  const p = await ownProject(c, idParam(c.req.param('id')))
  if (!p) return c.json({ error: 'Not found' }, 404)
  await projectRepo.remove(p.id)
  return c.body(null, 204)
})
ws.get('/projects/:id/members', async (c) => {
  const p = await ownProject(c, idParam(c.req.param('id')))
  if (!p) return c.json({ error: 'Not found' }, 404)
  const rows = await projectRepo.members(c.get('workspace').id, p.id)
  return c.json(rows.filter((m) => m.role === 'admin' || m.accessAll || m.explicit !== null).map(({ id, name, email, role, accessAll }) => ({ id, name, email, role, access: role === 'admin' || accessAll ? 'all' : 'project' })))
})
// Only restricted members can be taken off a single project; "all projects" members are managed on the Members page.
ws.delete('/projects/:id/members/:userId', async (c) => {
  const denied = adminOnly(c)
  if (denied) return denied
  const p = await ownProject(c, idParam(c.req.param('id')))
  if (!p) return c.json({ error: 'Not found' }, 404)
  const userId = idParam(c.req.param('userId'))
  const target = (await projectRepo.members(c.get('workspace').id, p.id)).find((m) => m.id === userId)
  if (!target || target.role === 'admin' || target.accessAll) return c.json({ error: 'Member has access to all projects' }, 400)
  await projectRepo.removeMember(p.id, userId)
  await notifyRemovedFromProject(p.workspaceId, c.get('user'), userId, p.name)
  return c.body(null, 204)
})
ws.get('/projects/:id/tasks', async (c) => {
  const p = await ownProject(c, idParam(c.req.param('id')))
  return p ? c.json(await taskRepo.byProject(p.id)) : c.json({ error: 'Not found' }, 404)
})

ws.post('/projects/:id/tasks', zValidator('json', createTask), async (c) => {
  const p = await ownProject(c, idParam(c.req.param('id')))
  if (!p) return c.json({ error: 'Not found' }, 404)
  const { labels, ...input } = c.req.valid('json')
  if (!(await validAssignee(p.workspaceId, input.assigneeId))) return c.json({ error: 'Invalid assignee' }, 400)
  const task = await taskRepo.create({ ...input, projectId: p.id, createdBy: c.get('user').id }, labels ?? [], p.workspaceId)
  await notifyAssigned(p.workspaceId, c.get('user'), task, task.assigneeId)
  return c.json(task, 201)
})

ws.get('/tasks/:id', async (c) => {
  const t = await ownTask(c, idParam(c.req.param('id')))
  return t ? c.json(t) : c.json({ error: 'Not found' }, 404)
})

ws.patch('/tasks/:id', zValidator('json', updateTask), async (c) => {
  const t = await ownTask(c, idParam(c.req.param('id')))
  if (!t) return c.json({ error: 'Not found' }, 404)
  const { labels, status, ...patch } = c.req.valid('json')
  const workspaceId = c.get('workspace').id
  if (!(await validAssignee(workspaceId, patch.assigneeId))) return c.json({ error: 'Invalid assignee' }, 400)
  if (status && status !== t.status) await taskRepo.setStatus(t.id, t.projectId, c.get('user').id, t.status, status)
  const updated = await taskRepo.update(t.id, patch, labels, workspaceId)
  if (patch.assigneeId !== undefined && patch.assigneeId !== t.assigneeId) await notifyAssigned(workspaceId, c.get('user'), updated, patch.assigneeId)
  if (status && status !== t.status) await notifyStatus(workspaceId, c.get('user'), updated, t.status, status)
  return c.json(updated)
})

// Board drag-and-drop: target column + the card it was dropped before (null = end).
ws.patch('/tasks/:id/move', zValidator('json', z.object({ status: z.enum(taskStatus), beforeId: z.number().int().positive().nullable() })), async (c) => {
  const t = await ownTask(c, idParam(c.req.param('id')))
  if (!t) return c.json({ error: 'Not found' }, 404)
  const { status, beforeId } = c.req.valid('json')
  await taskRepo.move(t.id, t.projectId, c.get('user').id, status, beforeId)
  if (status !== t.status) await notifyStatus(c.get('workspace').id, c.get('user'), t, t.status, status)
  return c.body(null, 204)
})

ws.delete('/tasks/:id', async (c) => {
  const t = await ownTask(c, idParam(c.req.param('id')))
  if (!t) return c.json({ error: 'Not found' }, 404)
  await taskRepo.remove(t.id)
  return c.body(null, 204)
})

ws.get('/me/tasks', async (c) => {
  const w = c.get('workspace')
  const mine = await taskRepo.mine(c.get('user').id, w.id)
  if (seesAllProjects(w)) return c.json(mine)
  // taken off a project, a restricted member stays assignee there but must no longer see the task
  const open = new Set((await projectRepo.listFor(w.id, c.get('user').id)).map((p) => p.id))
  return c.json(mine.filter((t) => open.has(t.projectId)))
})
ws.get('/me/stats/week', async (c) => c.json(await weekStats(c.get('user').id, c.get('workspace').id)))

ws.route('/', notifications)
ws.route('/', collab)
ws.route('/', team)
ws.route('/', tokens)
withUser.route('/', ws)
base.route('/', withUser)

export const api = new Hono<AuthEnv>()
api.route('/', publicInvites) // registered before requireAuth on purpose
api.route('/', mcpRoutes(base)) // same: MCP clients send a personal token, not a Clerk session
api.use(requireAuth)
api.route('/', base)
