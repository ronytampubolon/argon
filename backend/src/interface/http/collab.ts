import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { activityRepo, backlogRepo, commentRepo, subtaskRepo } from '../../infrastructure/repositories'
import { taskPriority } from '../../infrastructure/db/schema'
import { notifyBacklogMoved, notifyMentions } from './notifications'
import { idParam, ownBacklog, ownProject, ownTask, validAssignee } from './access'
import type { WorkspaceEnv } from './middleware/workspace'

// Subtasks, comments, activity and backlog.
export const collab = new Hono<WorkspaceEnv>()
const notFound = (c: { json: (b: unknown, s: 404) => Response }) => c.json({ error: 'Not found' }, 404)

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const backlogFields = {
  title: z.string().trim().min(1).max(255),
  description: z.string().nullish(),
  assigneeId: z.number().int().positive().nullish(),
  priority: z.enum(taskPriority),
  startDate: date.nullish(),
  dueDate: date.nullish(),
  labels: z.array(z.string()).max(20),
}
const createBacklog = z.object(backlogFields).partial({ priority: true, labels: true }).required({ title: true })
const updateBacklog = z.object({ ...backlogFields, state: z.enum(['planned', 'archived']) }).partial()
const subtaskTitle = z.object({ title: z.string().trim().min(1).max(255) })

// --- activity
collab.get('/projects/:id/activities', async (c) => {
  const p = await ownProject(c, idParam(c.req.param('id')))
  return p ? c.json(await activityRepo.byProject(p.id)) : notFound(c)
})

// --- comments
collab.get('/tasks/:id/comments', async (c) => {
  const t = await ownTask(c, idParam(c.req.param('id')))
  return t ? c.json(await commentRepo.list(t.id)) : notFound(c)
})
collab.post('/tasks/:id/comments', zValidator('json', z.object({ body: z.string().trim().min(1).max(5000) })), async (c) => {
  const t = await ownTask(c, idParam(c.req.param('id')))
  if (!t) return notFound(c)
  const { body } = c.req.valid('json')
  await commentRepo.add(t.id, t.projectId, c.get('user').id, body)
  await notifyMentions(c.get('workspace').id, c.get('user'), t, body)
  return c.json(await commentRepo.list(t.id), 201)
})

// --- subtasks (of a task or of a backlog item)
collab.get('/tasks/:id/subtasks', async (c) => {
  const t = await ownTask(c, idParam(c.req.param('id')))
  return t ? c.json(await subtaskRepo.list({ taskId: t.id })) : notFound(c)
})
collab.post('/tasks/:id/subtasks', zValidator('json', subtaskTitle), async (c) => {
  const t = await ownTask(c, idParam(c.req.param('id')))
  return t ? c.json(await subtaskRepo.create({ taskId: t.id }, c.req.valid('json').title), 201) : notFound(c)
})
collab.get('/backlog/:id/subtasks', async (c) => {
  const b = await ownBacklog(c, idParam(c.req.param('id')))
  return b ? c.json(await subtaskRepo.list({ backlogItemId: b.id })) : notFound(c)
})
collab.post('/backlog/:id/subtasks', zValidator('json', subtaskTitle), async (c) => {
  const b = await ownBacklog(c, idParam(c.req.param('id')))
  return b ? c.json(await subtaskRepo.create({ backlogItemId: b.id }, c.req.valid('json').title), 201) : notFound(c)
})

async function ownSubtask(c: Parameters<typeof ownTask>[0], id: number) {
  const s = await subtaskRepo.get(id)
  if (!s) return undefined
  const parent = s.taskId ? await ownTask(c, s.taskId) : await ownBacklog(c, s.backlogItemId!)
  return parent ? s : undefined
}
collab.patch('/subtasks/:id', zValidator('json', z.object({ title: z.string().trim().min(1).max(255), status: z.enum(['pending', 'done']) }).partial()), async (c) => {
  const s = await ownSubtask(c, idParam(c.req.param('id')))
  return s ? c.json(await subtaskRepo.update(s.id, c.req.valid('json'))) : notFound(c)
})
collab.delete('/subtasks/:id', async (c) => {
  const s = await ownSubtask(c, idParam(c.req.param('id')))
  if (!s) return notFound(c)
  await subtaskRepo.remove(s.id)
  return c.body(null, 204)
})

// --- backlog
collab.get('/projects/:id/backlog', async (c) => {
  const p = await ownProject(c, idParam(c.req.param('id')))
  return p ? c.json(await backlogRepo.byProject(p.id)) : notFound(c)
})
collab.post('/projects/:id/backlog', zValidator('json', createBacklog), async (c) => {
  const p = await ownProject(c, idParam(c.req.param('id')))
  if (!p) return notFound(c)
  const { labels, ...input } = c.req.valid('json')
  if (!(await validAssignee(p.workspaceId, input.assigneeId))) return c.json({ error: 'Invalid assignee' }, 400)
  return c.json(await backlogRepo.create({ ...input, projectId: p.id, createdBy: c.get('user').id }, labels ?? [], p.workspaceId), 201)
})
collab.get('/backlog/:id', async (c) => {
  const b = await ownBacklog(c, idParam(c.req.param('id')))
  return b ? c.json(b) : notFound(c)
})
collab.patch('/backlog/:id', zValidator('json', updateBacklog), async (c) => {
  const b = await ownBacklog(c, idParam(c.req.param('id')))
  if (!b) return notFound(c)
  const { labels, ...patch } = c.req.valid('json')
  const workspaceId = c.get('workspace').id
  if (!(await validAssignee(workspaceId, patch.assigneeId))) return c.json({ error: 'Invalid assignee' }, 400)
  return c.json(await backlogRepo.update(b.id, patch, labels, workspaceId))
})
collab.delete('/backlog/:id', async (c) => {
  const b = await ownBacklog(c, idParam(c.req.param('id')))
  if (!b) return notFound(c)
  await backlogRepo.remove(b.id)
  return c.body(null, 204)
})
collab.post('/backlog/:id/move-to-task', async (c) => {
  const b = await ownBacklog(c, idParam(c.req.param('id')))
  if (!b) return notFound(c)
  const task = await backlogRepo.moveToTask(b.id, c.get('workspace').id)
  await notifyBacklogMoved(c.get('workspace').id, c.get('user'), task)
  return c.json(task, 201)
})
