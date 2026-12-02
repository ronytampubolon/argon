// Usage: bun run seed you@example.com
// Adds a demo project (tasks in every status, a backlog item, a doc) to an existing user's workspace.
// The user must have signed in once so their users row exists; a workspace is created if they have none.
import { eq } from 'drizzle-orm'
import { db } from './infrastructure/db/client'
import { projects, users } from './infrastructure/db/schema'
import { backlogRepo, docRepo, projectRepo, subtaskRepo, taskRepo, workspaceRepo } from './infrastructure/repositories'

const email = process.argv[2]
if (!email) {
  console.error('Usage: bun run seed <email of a signed-in user>')
  process.exit(1)
}
const user = (await db.select().from(users).where(eq(users.email, email)))[0]
if (!user) {
  console.error(`No user with email ${email}. Sign in to the app once first.`)
  process.exit(1)
}

const ws = (await workspaceRepo.membership(user.id))?.id ?? (await workspaceRepo.create('Demo workspace', user.id))
if ((await projectRepo.list(ws)).some((p) => p.name === 'Demo project')) {
  console.log('Demo project already exists, nothing to do.')
  process.exit(0)
}

const pid = await projectRepo.create(ws, user.id, 'Demo project', 'Sample data created by the seed script')
const day = (n: number) => new Date(Date.now() + n * 864e5).toLocaleDateString('sv')
const samples = [
  ['Write project brief', 'done', 'low', -3],
  ['Design the board view', 'in_review', 'high', 1],
  ['Implement invitations', 'in_progress', 'urgent', 2],
  ['Plan the next sprint', 'todo', 'medium', 7],
] as const
for (const [title, status, priority, due] of samples) {
  const t = await taskRepo.create({ projectId: pid, title, priority, assigneeId: user.id, dueDate: day(due), createdBy: user.id }, ['demo'], ws)
  if (status !== 'todo') await taskRepo.setStatus(t.id, pid, user.id, 'todo', status)
  if (title.startsWith('Implement')) await subtaskRepo.create({ taskId: t.id }, 'Send email with Resend')
}
await backlogRepo.create({ projectId: pid, title: 'Dark mode polish', createdBy: user.id }, ['idea'], ws)
await docRepo.create({
  projectId: pid,
  title: 'Welcome',
  content: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Project wiki lives here.' }] }] }),
  createdBy: user.id,
})
console.log(`Seeded "Demo project" in workspace ${ws}.`)
process.exit(0)
