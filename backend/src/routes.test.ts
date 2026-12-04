import { afterAll, beforeAll, expect, mock, test } from 'bun:test'
import { eq, inArray } from 'drizzle-orm'
import { createMiddleware } from 'hono/factory'
import { db } from './infrastructure/db/client'
import { projectMembers, users, workspaceMembers } from './infrastructure/db/schema'
import { inviteRepo, memberRepo, userRepo, workspaceRepo } from './infrastructure/repositories'
import { cleanupWorkspace } from './test-utils'

// Replace Clerk token verification: the test says who it is via a header. Everything else is real (routes, DB).
mock.module('./interface/http/middleware/auth', () => ({
  requireAuth: createMiddleware(async (c, next) => {
    c.set('clerkUserId', c.req.header('x-test-user'))
    await next()
  }),
}))
// Record emails instead of sending them.
const sent: { to: string; subject: string }[] = []
mock.module('./infrastructure/mailer', () => ({
  sendInvitation: async () => {},
  sendNotification: async (to: string, subject: string) => void sent.push({ to, subject }),
}))
const { api } = await import('./interface/http/routes')
const { Hono } = await import('hono')
const app = new Hono().route('/api', api)

type U = { id: number; clerkUserId: string; email: string }
const call = (who: U | string, method: string, path: string, body?: unknown, workspaceId?: number) =>
  app.request(`/api${path}`, {
    method,
    headers: { 'x-test-user': typeof who === 'string' ? who : who.clerkUserId, 'content-type': 'application/json', ...(workspaceId && { 'x-workspace-id': String(workspaceId) }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

let A: U, B: U, M: U, N: U
let wsA: number, wsB: number

beforeAll(async () => {
  const mk = (k: string) => userRepo.upsert({ clerkUserId: `test_routes_${k}`, email: `${k}@routes.test`, name: k, avatarUrl: null })
  ;[A, B, M, N] = await Promise.all(['a', 'b', 'm', 'n'].map(mk))
  wsA = await workspaceRepo.create('WS A', A.id)
  wsB = await workspaceRepo.create('WS B', B.id)
  await db.insert(workspaceMembers).values({ workspaceId: wsA, userId: M.id, role: 'member' })
})

afterAll(async () => {
  await cleanupWorkspace(wsA)
  await cleanupWorkspace(wsB)
  await db.delete(users).where(inArray(users.id, [A.id, B.id, M.id, N.id]))
})

test('auth gates: unsynced user 409, user without workspace 403, public invite lookup 404', async () => {
  expect((await call('test_routes_ghost', 'GET', '/projects')).status).toBe(409)
  expect((await call(N, 'GET', '/projects')).status).toBe(403)
  expect((await call(N, 'GET', '/invitations/nope')).status).toBe(404)
})

test('workspace isolation and task flow', async () => {
  const project = await (await call(A, 'POST', '/projects', { name: 'P' })).json()
  expect((await (await call(B, 'GET', '/projects')).json()).length).toBe(0)
  expect((await call(B, 'GET', `/projects/${project.id}`)).status).toBe(404)
  expect((await call(B, 'GET', `/projects/${project.id}/tasks`)).status).toBe(404)

  expect((await call(A, 'POST', `/projects/${project.id}/tasks`, { title: '' })).status).toBe(400)
  expect((await call(A, 'POST', `/projects/${project.id}/tasks`, { title: 'x', assigneeId: B.id })).status).toBe(400) // outsider
  const created = await call(A, 'POST', `/projects/${project.id}/tasks`, { title: 'x', assigneeId: M.id, labels: ['l'] })
  expect(created.status).toBe(201)
  const task = await created.json()
  expect(task.status).toBe('todo')
  expect((await call(B, 'GET', `/tasks/${task.id}`)).status).toBe(404)
  expect((await call(B, 'PATCH', `/tasks/${task.id}`, { status: 'done' })).status).toBe(404)
  expect((await call(B, 'DELETE', `/tasks/${task.id}`)).status).toBe(404)

  expect((await call(M, 'PATCH', `/tasks/${task.id}`, { status: 'in_review' })).status).toBe(200)
  const feed = await (await call(A, 'GET', `/projects/${project.id}/activities`)).json()
  expect(feed.map((a: { type: string }) => a.type).sort()).toEqual(['project_created', 'status_changed'])
  expect((await (await call(M, 'GET', '/me/tasks')).json()).length).toBe(1)
})

test('backlog item moves to a Todo task over HTTP', async () => {
  const project = await (await call(A, 'POST', '/projects', { name: 'P2' })).json()
  const item = await (await call(A, 'POST', `/projects/${project.id}/backlog`, { title: 'idea' })).json()
  expect((await call(B, 'POST', `/backlog/${item.id}/move-to-task`)).status).toBe(404)
  const res = await call(A, 'POST', `/backlog/${item.id}/move-to-task`)
  expect(res.status).toBe(201)
  expect((await res.json()).status).toBe('todo')
  expect((await call(A, 'GET', `/backlog/${item.id}`)).status).toBe(404)
})

test('admin-only actions are guarded', async () => {
  expect((await call(M, 'POST', '/workspaces/invitations', { email: 'x@y.test' })).status).toBe(403)
  expect((await call(M, 'GET', '/workspaces/invitations')).status).toBe(403)
  expect((await call(M, 'DELETE', `/workspaces/members/${A.id}`)).status).toBe(403)
  expect((await call(A, 'POST', '/workspaces/invitations', { email: 'not-an-email' })).status).toBe(400)
  expect((await call(A, 'POST', '/workspaces/invitations', { email: M.email })).status).toBe(409) // already a member
  expect((await call(A, 'DELETE', `/workspaces/members/${A.id}`)).status).toBe(400) // not yourself
  expect((await call(A, 'DELETE', '/me')).status).toBe(409) // admin with teammates
})

test('documents validate content and respect workspace', async () => {
  const project = await (await call(A, 'POST', '/projects', { name: 'P3' })).json()
  const url = `/projects/${project.id}/documents`
  expect((await call(A, 'POST', url, { title: 't', content: 'not json' })).status).toBe(400)
  expect((await call(A, 'POST', url, { title: 't', content: '{"type":"paragraph"}' })).status).toBe(400)
  const doc = await (await call(A, 'POST', url, { title: 't', content: '{"type":"doc","content":[]}' })).json()
  expect((await call(B, 'GET', `/documents/${doc.id}`)).status).toBe(404)
  expect((await call(M, 'GET', `/documents/${doc.id}`)).status).toBe(200)
})

test('a removed member loses access and their tasks are unassigned', async () => {
  const project = await (await call(A, 'POST', '/projects', { name: 'P4' })).json()
  const task = await (await call(A, 'POST', `/projects/${project.id}/tasks`, { title: 't', assigneeId: M.id })).json()
  expect((await call(A, 'DELETE', `/workspaces/members/${M.id}`)).status).toBe(204)
  expect((await call(M, 'GET', '/projects')).status).toBe(403)
  expect((await (await call(A, 'GET', `/tasks/${task.id}`)).json()).assigneeId).toBeNull()
  expect(await db.select().from(workspaceMembers).where(eq(workspaceMembers.userId, M.id))).toEqual([])
})

test('board ordering: within a column, across columns, stale target, many halvings', async () => {
  const project = await (await call(A, 'POST', '/projects', { name: 'Order' })).json()
  const mkTask = async (title: string) => (await (await call(A, 'POST', `/projects/${project.id}/tasks`, { title })).json()).id as number
  const col = async (status: string) =>
    ((await (await call(A, 'GET', `/projects/${project.id}/tasks`)).json()) as { id: number; status: string }[]).filter((t) => t.status === status).map((t) => t.id)
  const move = (id: number, status: string, beforeId: number | null, who: U = A) => call(who, 'PATCH', `/tasks/${id}/move`, { status, beforeId })

  const [t1, t2, t3] = [await mkTask('1'), await mkTask('2'), await mkTask('3')]
  expect(await col('todo')).toEqual([t1, t2, t3]) // new tasks go to the end

  expect((await move(t3, 'todo', t1)).status).toBe(204)
  expect(await col('todo')).toEqual([t3, t1, t2])
  await move(t1, 'todo', null)
  expect(await col('todo')).toEqual([t3, t2, t1])

  await move(t2, 'done', null) // across columns, logged as a status change
  expect(await col('todo')).toEqual([t3, t1])
  expect(await col('done')).toEqual([t2])
  await move(t1, 'done', t2)
  expect(await col('done')).toEqual([t1, t2])
  await move(t3, 'done', 999_999_999) // stale/unknown target → end of column
  expect(await col('done')).toEqual([t1, t2, t3])
  const feed = (await (await call(A, 'GET', `/projects/${project.id}/activities`)).json()) as { type: string }[]
  expect(feed.filter((a) => a.type === 'status_changed').length).toBe(3)

  const t4 = await mkTask('4')
  await call(A, 'PATCH', `/tasks/${t4}`, { status: 'done' }) // button path lands at the end too
  expect(await col('done')).toEqual([t1, t2, t3, t4])

  // Repeatedly insert between the first two: forces float gaps to shrink until the column is renumbered.
  let model = await col('done')
  for (let i = 0; i < 45; i++) {
    const last = model[model.length - 1]!
    await move(last, 'done', model[1]!)
    model = [model[0]!, last, ...model.slice(1, -1)]
    if (i % 15 === 14) expect(await col('done')).toEqual(model)
  }
  expect(await col('done')).toEqual(model)

  expect((await move(t1, 'done', null, B)).status).toBe(404)
  expect((await call(A, 'PATCH', `/tasks/${t1}/move`, { status: 'nope', beforeId: null })).status).toBe(400)
})

test('project key is validated, uppercased and unique per workspace', async () => {
  expect((await call(A, 'POST', '/projects', { name: 'K', key: '1x' })).status).toBe(400)
  const p = await (await call(A, 'POST', '/projects', { name: 'K', key: 'kk1' })).json()
  expect(p.key).toBe('KK1')
  expect((await call(A, 'POST', '/projects', { name: 'K2', key: 'KK1' })).status).toBe(409)
  expect((await call(A, 'PATCH', `/projects/${p.id}`, { key: 'kk1' })).status).toBe(200) // own key is not a clash
})

test('workspace onboarding needs size and type', async () => {
  expect((await call(N, 'POST', '/workspaces', { name: 'X' })).status).toBe(400)
  expect((await call(N, 'POST', '/workspaces', { name: 'X', size: '5', type: 'crm' })).status).toBe(400)
  const res = await call(N, 'POST', '/workspaces', { name: 'X', description: 'd', size: '10-100', type: 'ai_automation' })
  expect(res.status).toBe(201)
  const w = await res.json()
  expect([w.description, w.size, w.type]).toEqual(['d', '10-100', 'ai_automation'])
  await cleanupWorkspace(w.id)
})

test('notifications: workspace created, assigned, mentioned, read and clear', async () => {
  const mine = async (who: U) => (await call(who, 'GET', '/notifications')).json() as Promise<{ id: number; type: string; readAt: string | null; taskId: number | null }[]>
  expect((await mine(A)).map((n) => n.type)).toContain('workspace_created') // earlier tests may have added status changes
  await call(A, 'DELETE', '/notifications')
  await db.delete(workspaceMembers).where(eq(workspaceMembers.userId, M.id)) // earlier tests may have removed or moved M
  await db.insert(workspaceMembers).values({ workspaceId: wsA, userId: M.id, role: 'member' })
  await call(M, 'DELETE', '/notifications') // start from an empty inbox: earlier tests assigned tasks to M
  sent.length = 0
  const project = await (await call(A, 'POST', '/projects', { name: 'Notify' })).json()
  const own = await (await call(A, 'POST', `/projects/${project.id}/tasks`, { title: 'mine', assigneeId: A.id })).json()
  expect((await mine(A)).length).toBe(0) // assigning to yourself is not news
  const task = await (await call(A, 'POST', `/projects/${project.id}/tasks`, { title: 'for M', assigneeId: M.id })).json()
  expect((await mine(M)).map((n) => n.type)).toEqual(['task_assigned'])

  await call(A, 'PATCH', `/tasks/${own.id}`, { assigneeId: M.id }) // reassigning notifies the new assignee
  expect((await mine(M)).length).toBe(2)

  await call(A, 'POST', `/tasks/${task.id}/comments`, { body: 'ping @mo and @A' }) // "@mo" is not "@m"; A mentioned self
  expect((await mine(M)).length).toBe(2)
  await call(A, 'POST', `/tasks/${task.id}/comments`, { body: 'ping @M, please look' })
  const list = await mine(M)
  expect(list[0]!.type).toBe('mention')
  expect(list[0]!.taskId).toBe(task.id)

  expect((await call(B, 'POST', `/notifications/${list[0]!.id}/read`)).status).toBe(204) // other user: no effect
  expect((await mine(M))[0]!.readAt).toBeNull()
  expect(((await (await call(M, 'GET', '/notifications/unread-count')).json()) as { count: number }).count).toBe(3)
  await call(M, 'POST', `/notifications/${list[0]!.id}/read`)
  expect(((await (await call(M, 'GET', '/notifications/unread-count')).json()) as { count: number }).count).toBe(2)
  await call(M, 'POST', '/notifications/read-all')
  expect(((await (await call(M, 'GET', '/notifications/unread-count')).json()) as { count: number }).count).toBe(0)

  // assigned + mention were emailed to M (setting is on by default); nothing went to A
  expect(sent.filter((e) => e.to === M.email).map((e) => e.subject)).toEqual(['Task assigned on Argon', 'Task assigned on Argon', 'You were mentioned on Argon'])
  expect(sent.some((e) => e.to === A.email)).toBe(false)

  // status changes: assignee and creator are told, the actor is not, and no email goes out
  sent.length = 0
  await call(A, 'PATCH', `/tasks/${task.id}`, { status: 'in_progress' })
  expect((await mine(M))[0]!.type).toBe('status_changed')
  expect((await mine(A)).some((n) => n.type === 'status_changed')).toBe(false)
  await call(M, 'PATCH', `/tasks/${task.id}/move`, { status: 'done', beforeId: null }) // drag-and-drop path
  expect((await mine(A))[0]!.type).toBe('status_changed')
  const item = await (await call(A, 'POST', `/projects/${project.id}/backlog`, { title: 'later', assigneeId: M.id })).json()
  await call(A, 'POST', `/backlog/${item.id}/move-to-task`)
  expect((await mine(M))[0]!.type).toBe('backlog_moved')
  expect(sent.length).toBe(0)

  // opting out of email keeps the inbox entry but stops the mail
  expect(((await (await call(M, 'PATCH', '/me/notifications', { emailNotifications: false })).json()) as { emailNotifications: boolean }).emailNotifications).toBe(false)
  expect(((await (await call(M, 'GET', '/me')).json()) as { emailNotifications: boolean }).emailNotifications).toBe(false)
  const before = (await mine(M)).length
  await call(A, 'POST', `/projects/${project.id}/tasks`, { title: 'quiet', assigneeId: M.id })
  expect((await mine(M)).length).toBe(before + 1)
  expect(sent.length).toBe(0)
  await call(M, 'PATCH', '/me/notifications', { emailNotifications: true })

  await call(A, 'DELETE', `/tasks/${task.id}`) // its notifications go with it
  expect((await mine(M)).some((n) => n.taskId === task.id)).toBe(false)
  await call(M, 'DELETE', '/notifications')
  expect((await mine(M)).length).toBe(0)
})

test('one user, several workspaces', async () => {
  const body = { name: 'A second', size: '1-10', type: 'crm' }
  const second = await (await call(A, 'POST', '/workspaces', body)).json() // used to be 409 "Already in a workspace"
  const names = async () => ((await (await call(A, 'GET', '/workspaces')).json()) as { id: number }[]).map((w) => w.id)
  expect(await names()).toEqual([wsA, second.id])

  // no header = oldest workspace; the header picks another; a workspace they don't belong to falls back
  const current = async (ws?: number) => ((await (await call(A, 'GET', '/workspaces/current', undefined, ws)).json()) as { id: number }).id
  expect([await current(), await current(second.id), await current(wsB)]).toEqual([wsA, second.id, wsA])

  // data stays inside its workspace
  const p = await (await call(A, 'POST', '/projects', { name: 'In second' }, second.id)).json()
  const t = await (await call(A, 'POST', `/projects/${p.id}/tasks`, { title: 'second task', assigneeId: A.id }, second.id)).json()
  const projectsIn = async (ws?: number) => ((await (await call(A, 'GET', '/projects', undefined, ws)).json()) as { id: number }[]).map((x) => x.id)
  expect(await projectsIn(second.id)).toEqual([p.id])
  expect(await projectsIn()).not.toContain(p.id)
  const mineIn = async (ws?: number) => ((await (await call(A, 'GET', '/me/tasks', undefined, ws)).json()) as { id: number }[]).map((x) => x.id)
  expect(await mineIn(second.id)).toEqual([t.id])
  expect(await mineIn()).not.toContain(t.id)

  // an existing account joins another workspace through an invitation sent to its own email
  const invite = (email: string, code: string) => inviteRepo.create({ workspaceId: wsB, email, code, expiresAt: new Date(Date.now() + 3600_000), invitedBy: B.id }, null)
  await invite(A.email, 'code-for-a')
  expect((await call(N, 'POST', '/invitations/code-for-a/join')).status).toBe(403) // someone else's invitation
  const inbox = async (who: U) => ((await (await call(who, 'GET', '/notifications', undefined, wsB)).json()) as { type: string; body: string }[])
  await call(B, 'DELETE', '/notifications', undefined, wsB)
  expect((await call(A, 'POST', '/invitations/code-for-a/join')).status).toBe(201)
  const joined = (await inbox(B)).filter((n) => n.type === 'member_joined') // the admin hears about it; the newcomer does not
  expect(joined.length).toBe(1)
  expect(joined[0]!.body).toContain('a accepted') // names the newcomer
  expect((await inbox(A)).some((n) => n.type === 'member_joined')).toBe(false)
  expect(await names()).toEqual([wsA, wsB, second.id])
  expect((await call(A, 'POST', '/invitations/code-for-a/join')).status).toBe(404) // already used
  await invite(A.email, 'again')
  expect((await call(A, 'POST', '/invitations/again/join')).status).toBe(409) // already a member

  // being removed from one workspace keeps assignments in the other
  const own = await (await call(A, 'POST', `/projects/${p.id}/tasks`, { title: 'keep me', assigneeId: A.id }, second.id)).json()
  await memberRepo.remove(wsB, A.id)
  expect(await names()).toEqual([wsA, second.id])
  expect(await mineIn(second.id)).toContain(own.id)

  await cleanupWorkspace(second.id)
})

test('removing a member from a project notifies them', async () => {
  await db.delete(workspaceMembers).where(eq(workspaceMembers.userId, M.id))
  await db.insert(workspaceMembers).values({ workspaceId: wsA, userId: M.id, role: 'member', accessAll: false }) // restricted: sees only chosen projects
  await call(M, 'DELETE', '/notifications')
  const project = await (await call(A, 'POST', '/projects', { name: 'Kick' })).json()
  await db.insert(projectMembers).values({ projectId: project.id, userId: M.id })
  expect((await call(M, 'GET', `/projects/${project.id}`)).status).toBe(200)

  expect((await call(M, 'DELETE', `/projects/${project.id}/members/${M.id}`)).status).toBe(403) // admins only
  expect((await call(A, 'DELETE', `/projects/${project.id}/members/${A.id}`)).status).toBe(400) // admins can't be removed
  expect((await call(A, 'DELETE', `/projects/${project.id}/members/${M.id}`)).status).toBe(204)

  expect((await call(M, 'GET', `/projects/${project.id}`)).status).toBe(404)
  const inbox = (await (await call(M, 'GET', '/notifications')).json()) as { type: string; body: string; taskId: number | null }[]
  expect(inbox.map((n) => n.type)).toEqual(['project_removed'])
  expect(inbox[0]!.body).toContain('"Kick"')
  expect(inbox[0]!.taskId).toBeNull()
})

test('workspace settings: admins edit them, the icon is an https link', async () => {
  await db.delete(workspaceMembers).where(eq(workspaceMembers.userId, M.id))
  await db.insert(workspaceMembers).values({ workspaceId: wsA, userId: M.id, role: 'member' })
  expect((await call(M, 'PATCH', '/workspaces/current', { name: 'Hijack' })).status).toBe(403)
  expect((await call(A, 'PATCH', '/workspaces/current', { iconUrl: 'javascript:alert(1)' })).status).toBe(400)
  expect((await call(A, 'PATCH', '/workspaces/current', { iconUrl: 'http://example.com/a.png' })).status).toBe(400)
  expect((await call(A, 'PATCH', '/workspaces/current', { name: '' })).status).toBe(400)
  const res = await call(A, 'PATCH', '/workspaces/current', { name: 'Renamed', description: 'About us', size: '100+', type: 'finance', iconUrl: 'https://example.com/a.png' })
  expect(res.status).toBe(200)
  expect(await res.json()).toMatchObject({ name: 'Renamed', description: 'About us', size: '100+', type: 'finance', iconUrl: 'https://example.com/a.png' })
  expect((await (await call(M, 'GET', '/workspaces/current')).json()).iconUrl).toBe('https://example.com/a.png') // members see it too
  expect((await (await call(A, 'PATCH', '/workspaces/current', { iconUrl: '' })).json()).iconUrl).toBeNull() // cleared
  expect((await (await call(A, 'PATCH', '/workspaces/current', { name: 'WS A' })).json()).iconUrl).toBeNull() // a partial update leaves the rest
})

test('folders: two levels, admin only, deleting one removes its projects', async () => {
  await db.delete(workspaceMembers).where(eq(workspaceMembers.userId, M.id))
  await db.insert(workspaceMembers).values({ workspaceId: wsA, userId: M.id, role: 'member', accessAll: false })
  const post = (who: U, body: unknown, ws?: number) => call(who, 'POST', '/folders', body, ws)
  const f1 = await (await post(A, { name: 'Folder A' })).json()
  const f2 = await (await post(A, { name: 'Folder B', parentId: f1.id })).json()
  const f3 = await (await post(A, { name: 'Unrelated' })).json()
  expect(f2.parentId).toBe(f1.id)
  expect((await post(A, { name: 'Folder C', parentId: f2.id })).status).toBe(400) // a third level is not allowed
  expect((await post(M, { name: 'Nope' })).status).toBe(403)
  const foreign = await (await post(B, { name: 'B folder' }, wsB)).json()
  expect((await post(A, { name: 'x', parentId: foreign.id })).status).toBe(400) // another workspace's folder

  const mk = async (name: string, folderId?: number) => (await (await call(A, 'POST', '/projects', { name, folderId })).json()) as { id: number; folderId: number | null }
  const inB = await mk('Deep', f2.id) // Folder A -> Folder B -> Project
  const inA = await mk('Direct', f1.id) // Folder A -> Project
  const loose = await mk('Loose')
  expect([inB.folderId, inA.folderId, loose.folderId]).toEqual([f2.id, f1.id, null])
  expect((await call(A, 'POST', '/projects', { name: 'x', folderId: foreign.id })).status).toBe(400)
  await call(A, 'POST', `/projects/${inB.id}/tasks`, { title: 'dies with it' })

  // a restricted member sees only the folders that lead to a project they can open
  await db.insert(projectMembers).values({ projectId: inB.id, userId: M.id })
  const names = async (who: U) => ((await (await call(who, 'GET', '/folders')).json()) as { name: string }[]).map((f) => f.name)
  expect(await names(M)).toEqual(['Folder A', 'Folder B'])
  expect(await names(A)).toEqual(['Folder A', 'Folder B', 'Unrelated'])
  expect(await names(M)).not.toContain('Unrelated')

  // moving a project out of its folder
  const moved = await mk('Mover', f3.id)
  expect(((await (await call(A, 'PATCH', `/projects/${moved.id}`, { folderId: null })).json()) as { folderId: number | null }).folderId).toBeNull()

  expect((await call(M, 'DELETE', `/folders/${f1.id}`)).status).toBe(403)
  expect((await call(B, 'DELETE', `/folders/${f1.id}`, undefined, wsB)).status).toBe(404) // not theirs
  expect((await call(A, 'DELETE', `/folders/${f1.id}`)).status).toBe(204)
  for (const gone of [inB, inA]) expect((await call(A, 'GET', `/projects/${gone.id}`)).status).toBe(404)
  expect((await call(A, 'GET', `/projects/${loose.id}`)).status).toBe(200) // not in the folder: untouched
  expect(await names(A)).toEqual(['Unrelated'])
  await call(A, 'DELETE', `/folders/${f3.id}`)
})
