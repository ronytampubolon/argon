import { createHash, randomBytes } from 'node:crypto'
import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { z } from 'zod'
import { tokenRepo } from '../../infrastructure/repositories'
import { taskPriority, taskStatus } from '../../infrastructure/db/schema'
import { idParam } from './access'
import type { AuthEnv } from './middleware/auth'
import type { WorkspaceEnv } from './middleware/workspace'

const TOKEN_DAYS = 90
const hash = (token: string) => createHash('sha256').update(token).digest('hex')

// --- token management, for the signed-in web user
export const tokens = new Hono<WorkspaceEnv>()
tokens.get('/tokens', async (c) => c.json(await tokenRepo.list(c.get('user').id, c.get('workspace').id)))
tokens.post('/tokens', zValidator('json', z.object({ name: z.string().trim().min(1).max(64) })), async (c) => {
  const token = `argon_${randomBytes(32).toString('base64url')}`
  await tokenRepo.add({ userId: c.get('user').id, workspaceId: c.get('workspace').id, name: c.req.valid('json').name, tokenHash: hash(token), expiresAt: new Date(Date.now() + TOKEN_DAYS * 86_400_000) })
  return c.json({ token }, 201) // the only time the token is ever shown
})
tokens.delete('/tokens/:id', async (c) => {
  await tokenRepo.remove(idParam(c.req.param('id')), c.get('user').id)
  return c.body(null, 204)
})

// --- the MCP server
type Call = (method: string, path: string, body?: unknown) => Response | Promise<Response>

const id = z.number().int().positive()
const date = z.string().describe('YYYY-MM-DD').nullable()
const fields = z
  .object({
    title: z.string(),
    description: z.string().nullable(),
    assigneeId: id.nullable().describe('a member id from list_project_members'),
    priority: z.enum(taskPriority),
    startDate: date,
    dueDate: date,
    labels: z.array(z.string()),
    status: z.enum(taskStatus),
  })
  .partial().shape

function server(call: Call) {
  const mcp = new McpServer({ name: 'argon', version: '1.0.0' })
  // Every tool goes through the web app's own routes, so permissions, validation and notifications are identical.
  const run = async (...requests: Parameters<Call>[]) => {
    const content: { type: 'text'; text: string }[] = []
    for (const request of requests) {
      const res = await call(...request)
      const text = await res.text()
      if (!res.ok) return { content: [{ type: 'text' as const, text: `Error ${res.status}: ${text}` }], isError: true }
      content.push({ type: 'text', text })
    }
    return { content }
  }
  const annotations = { readOnlyHint: true }

  mcp.registerTool('list_projects', { description: 'Projects you can open in this workspace.', annotations }, () => run(['GET', '/projects']))
  mcp.registerTool('list_project_members', { description: 'People who can open a project, for assigning tasks.', inputSchema: { projectId: id }, annotations }, ({ projectId }) => run(['GET', `/projects/${projectId}/members`]))
  mcp.registerTool('list_my_tasks', { description: 'Tasks assigned to you.', annotations }, () => run(['GET', '/me/tasks']))
  mcp.registerTool('list_tasks', { description: 'All tasks of a project.', inputSchema: { projectId: id }, annotations }, ({ projectId }) => run(['GET', `/projects/${projectId}/tasks`]))
  mcp.registerTool('get_task', { description: 'A task, followed by its comments and its subtasks.', inputSchema: { taskId: id }, annotations }, ({ taskId }) =>
    run(['GET', `/tasks/${taskId}`], ['GET', `/tasks/${taskId}/comments`], ['GET', `/tasks/${taskId}/subtasks`]),
  )
  mcp.registerTool('create_task', { description: 'Create a task in a project.', inputSchema: { ...fields, projectId: id, title: z.string() } }, ({ projectId, ...task }) =>
    run(['POST', `/projects/${projectId}/tasks`, task]),
  )
  mcp.registerTool('update_task', { description: 'Change a task, including its status. Only the fields you send change; labels replace the whole list.', inputSchema: { ...fields, taskId: id } }, ({ taskId, ...patch }) =>
    run(['PATCH', `/tasks/${taskId}`, patch]),
  )
  mcp.registerTool('add_comment', { description: 'Comment on a task.', inputSchema: { taskId: id, body: z.string() } }, ({ taskId, body }) => run(['POST', `/tasks/${taskId}/comments`, { body }]))
  return mcp
}

type InternalEnv = AuthEnv & { Bindings: { clerkUserId: string } }

// `base` is the signed-in API; here the token stands in for the Clerk session that normally sets clerkUserId.
export function mcpRoutes(base: Hono<AuthEnv>) {
  let internal: Hono<InternalEnv> | undefined
  const app = new Hono()
  app.all('/mcp', async (c) => {
    const token = c.req.header('Authorization')?.match(/^Bearer (argon_[\w-]+)$/)?.[1]
    const owner = token ? await tokenRepo.owner(hash(token)) : undefined
    if (!owner) return c.json({ error: 'Unauthorized' }, 401)
    if (c.req.method !== 'POST') return c.body(null, 405) // stateless: no server stream, no session to delete

    // built on first request, after routes.ts has finished registering `base`
    internal ??= new Hono<InternalEnv>()
      .use(async (ctx, next) => {
        ctx.set('clerkUserId', ctx.env.clerkUserId)
        await next()
      })
      .route('/', base)
    const call: Call = (method, path, body) =>
      internal!.request(
        path,
        { method, headers: { 'content-type': 'application/json', 'x-workspace-id': String(owner.workspaceId) }, body: body === undefined ? undefined : JSON.stringify(body) },
        { clerkUserId: owner.clerkUserId },
      )

    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
    await server(call).connect(transport)
    return transport.handleRequest(c.req.raw)
  })
  return app
}
