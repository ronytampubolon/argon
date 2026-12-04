import { Hono } from 'hono'
import { env } from '../../config/env'
import { sendNotification } from '../../infrastructure/mailer'
import { notificationRepo, projectRepo, type NewNotification } from '../../infrastructure/repositories'
import { idParam } from './access'
import type { WorkspaceEnv } from './middleware/workspace'

export const notifications = new Hono<WorkspaceEnv>()

notifications.get('/notifications', async (c) => c.json(await notificationRepo.list(c.get('user').id, c.get('workspace').id)))
notifications.get('/notifications/unread-count', async (c) => c.json({ count: await notificationRepo.unreadCount(c.get('user').id, c.get('workspace').id) }))
notifications.post('/notifications/read-all', async (c) => {
  await notificationRepo.markAllRead(c.get('user').id, c.get('workspace').id)
  return c.body(null, 204)
})
notifications.post('/notifications/:id/read', async (c) => {
  await notificationRepo.markRead(idParam(c.req.param('id')), c.get('user').id)
  return c.body(null, 204)
})
notifications.delete('/notifications', async (c) => {
  await notificationRepo.clear(c.get('user').id, c.get('workspace').id)
  return c.body(null, 204)
})

type Actor = { id: number; name: string | null; email: string }
type Task = { id: number; title: string; projectId: number }
type Member = Awaited<ReturnType<typeof projectRepo.members>>[number]

const STATUS = { todo: 'To do', in_progress: 'In progress', in_review: 'In review', done: 'Done' } as Record<string, string>
const label = (u: { name: string | null; email: string }) => u.name ?? u.email

// Members who can open the project: only they get notified, so a link never leads to a 404.
async function whoCanSee(workspaceId: number, projectId: number) {
  const rows = await projectRepo.members(workspaceId, projectId)
  return rows.filter((m) => m.role === 'admin' || m.accessAll || m.explicit !== null)
}

// Stores one row per recipient. Only assigned and mention are also emailed, and only to people who left
// "email notifications" on. A mail failure is logged, never raised: the request already succeeded.
async function deliver(recipients: Member[], make: (m: Member) => NewNotification, email: boolean) {
  if (!recipients.length) return
  await notificationRepo.add(recipients.map(make))
  if (!email) return
  const results = await Promise.allSettled(
    recipients.filter((m) => m.emailNotifications).map((m) => {
      const n = make(m)
      const text = `${n.body}\n\nOpen the task: ${env.APP_URL}/tasks/${n.taskId}\n\nYou can turn these emails off in your profile settings: ${env.APP_URL}/settings/profile`
      return sendNotification(m.email, `${n.title} on Argon`, text)
    }),
  )
  for (const r of results) if (r.status === 'rejected') console.error('notification email failed', r.reason)
}

export async function notifyAssigned(workspaceId: number, actor: Actor, task: Task, assigneeId: number | null | undefined) {
  if (!assigneeId || assigneeId === actor.id) return
  const to = (await whoCanSee(workspaceId, task.projectId)).filter((m) => m.id === assigneeId)
  await deliver(to, (m) => ({ workspaceId, userId: m.id, actorId: actor.id, type: 'task_assigned', title: 'Task assigned', body: `${label(actor)} assigned you "${task.title}".`, taskId: task.id }), true)
}

// "@Full Name" or "@email" (case-insensitive, must end at a word boundary so "@Ann" never matches "@Anna").
export async function notifyMentions(workspaceId: number, actor: Actor, task: Task, text: string) {
  if (!text.includes('@')) return
  const lower = text.toLowerCase()
  const mentioned = (await whoCanSee(workspaceId, task.projectId)).filter((m) => {
    if (m.id === actor.id) return false
    return [m.name, m.email].some((handle) => {
      if (!handle) return false
      const needle = `@${handle.toLowerCase()}`
      for (let i = lower.indexOf(needle); i !== -1; i = lower.indexOf(needle, i + 1)) {
        if (!/[\p{L}\p{N}_]/u.test(lower[i + needle.length] ?? ' ')) return true
      }
      return false
    })
  })
  const snippet = text.length > 140 ? `${text.slice(0, 140)}…` : text
  await deliver(mentioned, (m) => ({ workspaceId, userId: m.id, actorId: actor.id, type: 'mention', title: 'You were mentioned', body: `${label(actor)} mentioned you on "${task.title}": ${snippet}`, taskId: task.id }), true)
}

// Status changes and backlog moves tell the task's assignee and creator (not whoever did it), in the inbox only.
async function notifyOwners(workspaceId: number, actor: Actor, task: Task & { assigneeId: number | null; createdBy: number }, type: 'status_changed' | 'backlog_moved', title: string, body: string) {
  const ids = new Set([task.assigneeId, task.createdBy])
  const to = (await whoCanSee(workspaceId, task.projectId)).filter((m) => ids.has(m.id) && m.id !== actor.id)
  await deliver(to, (m) => ({ workspaceId, userId: m.id, actorId: actor.id, type, title, body, taskId: task.id }), false)
}

export const notifyStatus = (workspaceId: number, actor: Actor, task: Task & { assigneeId: number | null; createdBy: number }, from: string, to: string) =>
  notifyOwners(workspaceId, actor, task, 'status_changed', 'Status changed', `${label(actor)} moved "${task.title}" from ${STATUS[from] ?? from} to ${STATUS[to] ?? to}.`)

export const notifyBacklogMoved = (workspaceId: number, actor: Actor, task: Task & { assigneeId: number | null; createdBy: number }) =>
  notifyOwners(workspaceId, actor, task, 'backlog_moved', 'Backlog item moved to task', `${label(actor)} moved "${task.title}" from the backlog to the board.`)

// Inbox only. No link: the person can no longer open the project.
export const notifyRemovedFromProject = (workspaceId: number, actor: Actor, userId: number, projectName: string) =>
  notificationRepo.add([{ workspaceId, userId, actorId: actor.id, type: 'project_removed', title: 'Removed from project', body: `${label(actor)} removed you from the project "${projectName}".` }])
