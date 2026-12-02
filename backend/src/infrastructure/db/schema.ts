import { mysqlTable, bigint, double, varchar, text, longtext, timestamp, date, mysqlEnum, boolean, json, primaryKey, unique } from 'drizzle-orm/mysql-core'

const id = () => bigint('id', { mode: 'number', unsigned: true }).primaryKey().autoincrement()
const fk = (name: string) => bigint(name, { mode: 'number', unsigned: true })
const createdAt = () => timestamp('created_at').defaultNow().notNull()

export const users = mysqlTable('users', {
  id: id(),
  clerkUserId: varchar('clerk_user_id', { length: 64 }).notNull().unique(),
  email: varchar('email', { length: 255 }).notNull(),
  name: varchar('name', { length: 255 }),
  avatarUrl: varchar('avatar_url', { length: 512 }),
  createdAt: createdAt(),
})

export const workspaces = mysqlTable('workspaces', {
  id: id(),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  size: mysqlEnum('size', ['1-10', '10-100', '100+']), // null on workspaces made before onboarding asked
  type: mysqlEnum('type', ['crm', 'productivity', 'finance', 'ai_automation']),
  createdBy: fk('created_by').notNull(),
  createdAt: createdAt(),
})

// One workspace per user in the MVP, hence unique(user_id).
export const workspaceMembers = mysqlTable('workspace_members', {
  workspaceId: fk('workspace_id').notNull(),
  userId: fk('user_id').notNull().unique(),
  role: mysqlEnum('role', ['admin', 'member']).notNull().default('member'),
  // false = non-admin sees only projects listed in project_members
  accessAll: boolean('access_all').notNull().default(true),
}, (t) => [primaryKey({ columns: [t.workspaceId, t.userId] })])

export const projects = mysqlTable('projects', {
  id: id(),
  workspaceId: fk('workspace_id').notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  key: varchar('key', { length: 10 }), // short code for ticket IDs; null on projects made before it existed
  description: text('description'),
  createdBy: fk('created_by').notNull(),
  createdAt: createdAt(),
}, (t) => [unique().on(t.workspaceId, t.key)])

export const projectMembers = mysqlTable('project_members', {
  projectId: fk('project_id').notNull(),
  userId: fk('user_id').notNull(),
}, (t) => [primaryKey({ columns: [t.projectId, t.userId] })])

export const taskStatus = ['todo', 'in_progress', 'in_review', 'done'] as const
export const taskPriority = ['low', 'medium', 'high', 'urgent'] as const

export const tasks = mysqlTable('tasks', {
  id: id(),
  projectId: fk('project_id').notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  status: mysqlEnum('status', taskStatus).notNull().default('todo'),
  // Order inside a status column; new/moved tasks get the midpoint between neighbours (see taskRepo.move).
  position: double('position').notNull().default(0),
  assigneeId: fk('assignee_id'),
  priority: mysqlEnum('priority', taskPriority).notNull().default('medium'),
  startDate: date('start_date', { mode: 'string' }),
  dueDate: date('due_date', { mode: 'string' }),
  createdBy: fk('created_by').notNull(),
  createdAt: createdAt(),
})

export const labels = mysqlTable('labels', {
  id: id(),
  workspaceId: fk('workspace_id').notNull(),
  name: varchar('name', { length: 64 }).notNull(),
}, (t) => [unique().on(t.workspaceId, t.name)])

export const taskLabels = mysqlTable('task_labels', {
  taskId: fk('task_id').notNull(),
  labelId: fk('label_id').notNull(),
}, (t) => [primaryKey({ columns: [t.taskId, t.labelId] })])

// Same fields as a task, minus status; state replaces it.
export const backlogItems = mysqlTable('backlog_items', {
  id: id(),
  projectId: fk('project_id').notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  state: mysqlEnum('state', ['planned', 'archived']).notNull().default('planned'),
  assigneeId: fk('assignee_id'),
  priority: mysqlEnum('priority', taskPriority).notNull().default('medium'),
  startDate: date('start_date', { mode: 'string' }),
  dueDate: date('due_date', { mode: 'string' }),
  createdBy: fk('created_by').notNull(),
  createdAt: createdAt(),
})

export const backlogLabels = mysqlTable('backlog_labels', {
  backlogItemId: fk('backlog_item_id').notNull(),
  labelId: fk('label_id').notNull(),
}, (t) => [primaryKey({ columns: [t.backlogItemId, t.labelId] })])

// Belongs to exactly one of task / backlog item.
export const subtasks = mysqlTable('subtasks', {
  id: id(),
  taskId: fk('task_id'),
  backlogItemId: fk('backlog_item_id'),
  title: varchar('title', { length: 255 }).notNull(),
  status: mysqlEnum('status', ['pending', 'done']).notNull().default('pending'),
  createdAt: createdAt(),
})

export const comments = mysqlTable('comments', {
  id: id(),
  taskId: fk('task_id').notNull(),
  userId: fk('user_id').notNull(),
  body: text('body').notNull(),
  createdAt: createdAt(),
})

export const invitations = mysqlTable('invitations', {
  id: id(),
  workspaceId: fk('workspace_id').notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  code: varchar('code', { length: 64 }).notNull().unique(),
  status: mysqlEnum('status', ['pending', 'accepted']).notNull().default('pending'),
  expiresAt: timestamp('expires_at').notNull(),
  invitedBy: fk('invited_by').notNull(),
  accessAll: boolean('access_all').notNull().default(true),
  createdAt: createdAt(),
})

export const invitationProjects = mysqlTable('invitation_projects', {
  invitationId: fk('invitation_id').notNull(),
  projectId: fk('project_id').notNull(),
}, (t) => [primaryKey({ columns: [t.invitationId, t.projectId] })])

// content is a Tiptap/ProseMirror JSON document (stored as text, never rendered as raw HTML).
export const documents = mysqlTable('documents', {
  id: id(),
  projectId: fk('project_id').notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  content: longtext('content').notNull(),
  createdBy: fk('created_by').notNull(),
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at').defaultNow().onUpdateNow().notNull(),
})

export const activities = mysqlTable('activities', {
  id: id(),
  projectId: fk('project_id').notNull(),
  taskId: fk('task_id'),
  actorId: fk('actor_id').notNull(),
  type: mysqlEnum('type', ['project_created', 'status_changed', 'comment_added']).notNull(),
  meta: json('meta'),
  createdAt: createdAt(),
})
