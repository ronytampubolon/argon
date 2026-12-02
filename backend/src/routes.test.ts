import { afterAll, beforeAll, expect, mock, test } from 'bun:test'
import { eq, inArray } from 'drizzle-orm'
import { createMiddleware } from 'hono/factory'
import { db } from './infrastructure/db/client'
import { users, workspaceMembers } from './infrastructure/db/schema'
import { userRepo, workspaceRepo } from './infrastructure/repositories'
import { cleanupWorkspace } from './test-utils'

// Replace Clerk token verification: the test says who it is via a header. Everything else is real (routes, DB).
mock.module('./interface/http/middleware/auth', () => ({
  requireAuth: createMiddleware(async (c, next) => {
    c.set('clerkUserId', c.req.header('x-test-user'))
    await next()
  }),
}))
const { api } = await import('./interface/http/routes')
const { Hono } = await import('hono')
const app = new Hono().route('/api', api)

type U = { id: number; clerkUserId: string; email: string }
const call = (who: U | string, method: string, path: string, body?: unknown) =>
  app.request(`/api${path}`, {
    method,
    headers: { 'x-test-user': typeof who === 'string' ? who : who.clerkUserId, 'content-type': 'application/json' },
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
