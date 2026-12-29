import { afterAll, beforeAll, expect, mock, test } from 'bun:test'
import { eq, inArray } from 'drizzle-orm'
import { createHash } from 'node:crypto'
import { Hono } from 'hono'
import { createMiddleware } from 'hono/factory'
import { db } from './infrastructure/db/client'
import { apiTokens, projectMembers, users, workspaceMembers } from './infrastructure/db/schema'
import { memberRepo, tokenRepo, userRepo, workspaceRepo } from './infrastructure/repositories'
import { cleanupWorkspace } from './test-utils'

// /mcp ignores requireAuth, but all test files share one module cache: mock it the same way routes.test.ts does.
mock.module('./interface/http/middleware/auth', () => ({
  requireAuth: createMiddleware(async (c, next) => {
    c.set('clerkUserId', c.req.header('x-test-user'))
    await next()
  }),
}))
const { api } = await import('./interface/http/routes')
const app = new Hono().route('/api', api)
const hash = (t: string) => createHash('sha256').update(t).digest('hex')

const rpc = async (token: string, method: string, params: unknown = {}) => {
  const res = await app.request('/api/mcp', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
  return { status: res.status, result: res.ok ? (await res.json()).result : undefined }
}
const tool = async (token: string, name: string, args: unknown = {}) => (await rpc(token, 'tools/call', { name, arguments: args })).result

let owner: number, member: number, ws: number, other: number
const give = async (token: string, userId: number, workspaceId: number, days = 1) =>
  tokenRepo.add({ userId, workspaceId, name: 't', tokenHash: hash(token), expiresAt: new Date(Date.now() + days * 86_400_000) })

beforeAll(async () => {
  const mk = async (k: string) => (await userRepo.upsert({ clerkUserId: `test_mcp_${k}`, email: `${k}@mcp.test`, name: k, avatarUrl: null })).id
  ;[owner, member] = [await mk('owner'), await mk('member')]
  ws = await workspaceRepo.create('MCP', owner)
  other = await workspaceRepo.create('MCP other', member)
  await db.insert(workspaceMembers).values({ workspaceId: ws, userId: member, role: 'member' })
  await give('argon_owner', owner, ws)
  await give('argon_member', member, ws)
  await give('argon_expired', owner, ws, -1)
})

afterAll(async () => {
  await cleanupWorkspace(ws)
  await cleanupWorkspace(other)
  await db.delete(apiTokens).where(inArray(apiTokens.userId, [owner, member]))
  await db.delete(users).where(inArray(users.id, [owner, member]))
})

test('rejects unknown and expired tokens', async () => {
  expect((await rpc('argon_nope', 'tools/list')).status).toBe(401)
  expect((await rpc('argon_expired', 'tools/list')).status).toBe(401)
})

test('create, update, comment and read a task', async () => {
  // the exact list: a new tool (a delete one above all) must be a deliberate change here
  const names = (await rpc('argon_owner', 'tools/list')).result.tools.map((t: { name: string }) => t.name)
  expect(names.sort()).toEqual(['add_comment', 'create_task', 'get_task', 'list_my_tasks', 'list_project_members', 'list_projects', 'list_tasks', 'update_task'])
  const projects = await tool('argon_owner', 'list_projects')
  expect(JSON.parse(projects.content[0].text)).toEqual([])
})

test('tools follow the web app permissions', async () => {
  const { projectRepo } = await import('./infrastructure/repositories')
  const project = await projectRepo.create(ws, owner, 'P')
  const task = JSON.parse((await tool('argon_owner', 'create_task', { projectId: project, title: 'x' })).content[0].text)
  expect((await tool('argon_owner', 'update_task', { taskId: task.id, status: 'done' })).isError).toBeUndefined()
  expect((await tool('argon_owner', 'add_comment', { taskId: task.id, body: 'hi' })).isError).toBeUndefined()
  const full = await tool('argon_owner', 'get_task', { taskId: task.id })
  expect(JSON.parse(full.content[0].text).status).toBe('done')
  expect(JSON.parse(full.content[1].text).length).toBe(1)
  expect((await tool('argon_owner', 'create_task', { projectId: project, title: '' })).isError).toBe(true)

  // a restricted member keeps nothing from a project they are not on: no tasks, no member list
  await tool('argon_owner', 'update_task', { taskId: task.id, assigneeId: member })
  const count = async () => JSON.parse((await tool('argon_member', 'list_my_tasks')).content[0].text).length
  expect(await count()).toBe(1) // still has access to all projects
  await db.update(workspaceMembers).set({ accessAll: false }).where(eq(workspaceMembers.userId, member))
  expect(await count()).toBe(0)
  expect((await tool('argon_member', 'list_project_members', { projectId: project })).isError).toBe(true)
  await db.insert(projectMembers).values({ projectId: project, userId: member })
  expect(await count()).toBe(1)
  await projectRepo.removeMember(project, member)

  // a token is pinned to its workspace and dies with the membership (no fallback to the member's other workspace)
  expect((await tool('argon_member', 'get_task', { taskId: task.id })).isError).toBe(true)
  await memberRepo.remove(ws, member)
  expect((await rpc('argon_member', 'tools/list')).status).toBe(401)
})
