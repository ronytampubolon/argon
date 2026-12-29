import { and, desc, getTableColumns, eq, gte, inArray, isNull, lt, ne, sql } from 'drizzle-orm'
import { db } from '../db/client'
import { activities, apiTokens, backlogItems, backlogLabels, comments, documents, folders, invitationProjects, invitations, labels, projectMembers, projects, subtasks, taskLabels, tasks, users, workspaceMembers, workspaces, notifications } from '../db/schema'

// shortcut: concrete drizzle repos without interfaces, extract interfaces in domain/ when a 2nd storage or mocks are needed.

export const userRepo = {
  async upsert(u: { clerkUserId: string; email: string; name: string | null; avatarUrl: string | null }) {
    await db.insert(users).values(u).onDuplicateKeyUpdate({ set: { email: u.email, name: u.name, avatarUrl: u.avatarUrl } })
    return (await db.select().from(users).where(eq(users.clerkUserId, u.clerkUserId)))[0]!
  },
  async byClerkId(clerkUserId: string) {
    return (await db.select().from(users).where(eq(users.clerkUserId, clerkUserId)))[0]
  },
}

export const workspaceRepo = {
  // The user's membership in `workspaceId`, or (no id, or an id they don't belong to) in their oldest workspace.
  async membership(userId: number, workspaceId?: number) {
    const rows = await db
      .select({ id: workspaces.id, name: workspaces.name, description: workspaces.description, iconUrl: workspaces.iconUrl, size: workspaces.size, type: workspaces.type, role: workspaceMembers.role, accessAll: workspaceMembers.accessAll })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
      .where(eq(workspaceMembers.userId, userId))
      .orderBy(workspaces.id)
    return rows.find((r) => r.id === workspaceId) ?? rows[0]
  },
  update: (id: number, patch: Partial<Pick<typeof workspaces.$inferInsert, 'name' | 'description' | 'iconUrl' | 'size' | 'type'>>) =>
    Object.keys(patch).length ? db.update(workspaces).set(patch).where(eq(workspaces.id, id)) : Promise.resolve(),
  forUser: (userId: number) =>
    db
      .select({ id: workspaces.id, name: workspaces.name, role: workspaceMembers.role })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
      .where(eq(workspaceMembers.userId, userId))
      .orderBy(workspaces.id),
  // Creator becomes admin, in one transaction.
  create: (name: string, userId: number, extra: { description?: string; size?: (typeof workspaces.size.enumValues)[number]; type?: (typeof workspaces.type.enumValues)[number] } = {}) =>
    db.transaction(async (tx) => {
      const [{ insertId }] = await tx.insert(workspaces).values({ name, ...extra, createdBy: userId })
      await tx.insert(workspaceMembers).values({ workspaceId: insertId, userId, role: 'admin' })
      await tx.insert(notifications).values({ workspaceId: insertId, userId, type: 'workspace_created', title: 'Workspace created', body: `Your workspace "${name}" has been created successfully.` })
      return insertId
    }),
  members: (workspaceId: number) =>
    db
      .select({ id: users.id, name: users.name, email: users.email, avatarUrl: users.avatarUrl, role: workspaceMembers.role, accessAll: workspaceMembers.accessAll, joinedAt: users.createdAt })
      .from(workspaceMembers)
      .innerJoin(users, eq(users.id, workspaceMembers.userId))
      .where(eq(workspaceMembers.workspaceId, workspaceId)),
}

// No FK cascades in the schema, so every child table is cleared by hand.
async function removeProjectIn(tx: Tx, id: number) {
  const taskIds = (await tx.select({ id: tasks.id }).from(tasks).where(eq(tasks.projectId, id))).map((r) => r.id)
  const backlogIds = (await tx.select({ id: backlogItems.id }).from(backlogItems).where(eq(backlogItems.projectId, id))).map((r) => r.id)
  if (taskIds.length) {
    await tx.delete(taskLabels).where(inArray(taskLabels.taskId, taskIds))
    await tx.delete(subtasks).where(inArray(subtasks.taskId, taskIds))
    await tx.delete(comments).where(inArray(comments.taskId, taskIds))
    await tx.delete(notifications).where(inArray(notifications.taskId, taskIds))
  }
  if (backlogIds.length) {
    await tx.delete(backlogLabels).where(inArray(backlogLabels.backlogItemId, backlogIds))
    await tx.delete(subtasks).where(inArray(subtasks.backlogItemId, backlogIds))
  }
  await tx.delete(tasks).where(eq(tasks.projectId, id))
  await tx.delete(backlogItems).where(eq(backlogItems.projectId, id))
  await tx.delete(documents).where(eq(documents.projectId, id))
  await tx.delete(activities).where(eq(activities.projectId, id))
  await tx.delete(projectMembers).where(eq(projectMembers.projectId, id))
  await tx.delete(invitationProjects).where(eq(invitationProjects.projectId, id))
  await tx.delete(projects).where(eq(projects.id, id))
}

export const folderRepo = {
  list: (workspaceId: number) => db.select().from(folders).where(eq(folders.workspaceId, workspaceId)).orderBy(folders.name),
  async get(id: number) {
    return (await db.select().from(folders).where(eq(folders.id, id)))[0]
  },
  async create(workspaceId: number, userId: number, name: string, parentId: number | null) {
    const [{ insertId }] = await db.insert(folders).values({ workspaceId, name, parentId, createdBy: userId })
    return (await folderRepo.get(insertId))!
  },
  // Deletes the folder, the folders directly inside it and every project in any of them, in one transaction.
  remove: (id: number) =>
    db.transaction(async (tx) => {
      const ids = [id, ...(await tx.select({ id: folders.id }).from(folders).where(eq(folders.parentId, id))).map((f) => f.id)]
      for (const p of await tx.select({ id: projects.id }).from(projects).where(inArray(projects.folderId, ids))) await removeProjectIn(tx, p.id)
      await tx.delete(folders).where(inArray(folders.id, ids))
    }),
}

export const projectRepo = {
  list: (workspaceId: number) => db.select().from(projects).where(eq(projects.workspaceId, workspaceId)),
  // Projects a restricted member was given access to.
  listFor: (workspaceId: number, userId: number) =>
    db
      .select(getTableColumns(projects))
      .from(projects)
      .innerJoin(projectMembers, eq(projectMembers.projectId, projects.id))
      .where(and(eq(projects.workspaceId, workspaceId), eq(projectMembers.userId, userId))),
  keyTaken: async (workspaceId: number, key: string, exceptId = 0) =>
    (await db.select({ id: projects.id }).from(projects).where(and(eq(projects.workspaceId, workspaceId), eq(projects.key, key), ne(projects.id, exceptId)))).length > 0,
  update: (id: number, patch: { name?: string; key?: string; folderId?: number | null; description?: string | null }) =>
    Object.keys(patch).length ? db.update(projects).set(patch).where(eq(projects.id, id)) : Promise.resolve(),
  remove: (id: number) => db.transaction((tx) => removeProjectIn(tx, id)),
  // Everyone who can see the project: admins and "all projects" members, plus restricted members given it.
  members: (workspaceId: number, projectId: number) =>
    db
      .select({ id: users.id, name: users.name, email: users.email, emailNotifications: users.emailNotifications, role: workspaceMembers.role, accessAll: workspaceMembers.accessAll, explicit: projectMembers.userId })
      .from(workspaceMembers)
      .innerJoin(users, eq(users.id, workspaceMembers.userId))
      .leftJoin(projectMembers, and(eq(projectMembers.userId, users.id), eq(projectMembers.projectId, projectId)))
      .where(eq(workspaceMembers.workspaceId, workspaceId)),
  removeMember: (projectId: number, userId: number) =>
    db.delete(projectMembers).where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId))),
  async hasMember(projectId: number, userId: number) {
    return (await db.select().from(projectMembers).where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)))).length > 0
  },
  async get(id: number) {
    return (await db.select().from(projects).where(eq(projects.id, id)))[0]
  },
  create: (workspaceId: number, userId: number, name: string, description?: string, key?: string, folderId?: number) =>
    db.transaction(async (tx) => {
      const [{ insertId }] = await tx.insert(projects).values({ workspaceId, name, key, folderId, description, createdBy: userId })
      await tx.insert(projectMembers).values({ projectId: insertId, userId })
      await tx.insert(activities).values({ projectId: insertId, actorId: userId, type: 'project_created' })
      return insertId
    }),
}

type TaskInput = typeof tasks.$inferInsert
type TaskStatus = NonNullable<TaskInput['status']>

async function endPosition(tx: Tx, projectId: number, status: TaskStatus) {
  const [row] = await tx
    .select({ max: sql<number>`coalesce(max(${tasks.position}), 0)` })
    .from(tasks)
    .where(and(eq(tasks.projectId, projectId), eq(tasks.status, status)))
  return Number(row!.max) + 1000
}

async function withLabels<T extends { id: number }>(rows: T[]) {
  const ids = rows.map((r) => r.id)
  const links = ids.length
    ? await db
        .select({ taskId: taskLabels.taskId, name: labels.name })
        .from(taskLabels)
        .innerJoin(labels, eq(labels.id, taskLabels.labelId))
        .where(inArray(taskLabels.taskId, ids))
    : []
  return rows.map((r) => ({ ...r, labels: links.filter((l) => l.taskId === r.id).map((l) => l.name) }))
}

export const taskRepo = {
  async byProject(projectId: number) {
    return withLabels(await db.select().from(tasks).where(eq(tasks.projectId, projectId)).orderBy(tasks.position, tasks.id))
  },
  async mine(userId: number, workspaceId: number) {
    const rows = await db.select(getTableColumns(tasks)).from(tasks).innerJoin(projects, eq(projects.id, tasks.projectId)).where(and(eq(tasks.assigneeId, userId), eq(projects.workspaceId, workspaceId)))
    return withLabels(rows)
  },
  async get(id: number) {
    const [row] = await db.select().from(tasks).where(eq(tasks.id, id))
    return row ? (await withLabels([row]))[0] : undefined
  },
  async create(input: Omit<TaskInput, 'id'>, labelNames: string[], workspaceId: number) {
    const id = await db.transaction(async (tx) => {
      const position = await endPosition(tx, input.projectId, input.status ?? 'todo')
      const [{ insertId }] = await tx.insert(tasks).values({ ...input, position })
      await setLabels(tx, insertId, workspaceId, labelNames)
      return insertId
    })
    return (await taskRepo.get(id))!
  },
  async update(id: number, patch: Partial<TaskInput>, labelNames: string[] | undefined, workspaceId: number) {
    await db.transaction(async (tx) => {
      if (Object.keys(patch).length) await tx.update(tasks).set(patch).where(eq(tasks.id, id))
      if (labelNames) await setLabels(tx, id, workspaceId, labelNames)
    })
    return (await taskRepo.get(id))!
  },
  async setStatus(id: number, projectId: number, actorId: number, from: string, to: string) {
    await db.transaction(async (tx) => {
      const position = await endPosition(tx, projectId, to as TaskStatus)
      await tx.update(tasks).set({ status: to as TaskStatus, position }).where(eq(tasks.id, id))
      await tx.insert(activities).values({ projectId, taskId: id, actorId, type: 'status_changed', meta: { from, to } })
    })
  },
  // Drag-and-drop: put the task into `to`, right before `beforeId` (null/unknown = end of the column).
  async move(id: number, projectId: number, actorId: number, to: TaskStatus, beforeId: number | null) {
    await db.transaction(async (tx) => {
      const [task] = await tx.select({ status: tasks.status }).from(tasks).where(eq(tasks.id, id))
      const col = await tx
        .select({ id: tasks.id, position: tasks.position })
        .from(tasks)
        .where(and(eq(tasks.projectId, projectId), eq(tasks.status, to), ne(tasks.id, id)))
        .orderBy(tasks.position, tasks.id)
      const at = beforeId == null ? -1 : col.findIndex((t) => t.id === beforeId)
      const idx = at === -1 ? col.length : at
      const prev = col[idx - 1]?.position
      const next = col[idx]?.position
      let position = prev === undefined ? (next === undefined ? 1000 : next - 1000) : next === undefined ? prev + 1000 : (prev + next) / 2
      // Float gap exhausted after many halvings: renumber the whole column in 1000 steps.
      if (prev !== undefined && next !== undefined && next - prev < 1e-6) {
        const order = [...col.slice(0, idx), { id }, ...col.slice(idx)]
        for (const [i, t] of order.entries()) if (t.id !== id) await tx.update(tasks).set({ position: (i + 1) * 1000 }).where(eq(tasks.id, t.id))
        position = (idx + 1) * 1000
      }
      await tx.update(tasks).set({ status: to, position }).where(eq(tasks.id, id))
      if (task && task.status !== to) await tx.insert(activities).values({ projectId, taskId: id, actorId, type: 'status_changed', meta: { from: task.status, to } })
    })
  },
  async remove(id: number) {
    await db.transaction(async (tx) => {
      await tx.delete(subtasks).where(eq(subtasks.taskId, id))
      await tx.delete(comments).where(eq(comments.taskId, id))
      await tx.delete(taskLabels).where(eq(taskLabels.taskId, id))
      await tx.delete(notifications).where(eq(notifications.taskId, id))
      await tx.delete(tasks).where(eq(tasks.id, id))
    })
  },
  // Status changes in [from, to) on tasks assigned to the user.
  statusChanges: (userId: number, workspaceId: number, from: Date, to: Date) =>
    db
      .select({ at: activities.createdAt, meta: activities.meta })
      .from(activities)
      .innerJoin(tasks, eq(tasks.id, activities.taskId))
      .innerJoin(projects, eq(projects.id, tasks.projectId))
      .where(and(eq(tasks.assigneeId, userId), eq(projects.workspaceId, workspaceId), eq(activities.type, 'status_changed'), gte(activities.createdAt, from), lt(activities.createdAt, to))),
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
async function labelIds(tx: Tx, workspaceId: number, names: string[]) {
  const clean = [...new Set(names.map((n) => n.trim()).filter(Boolean))]
  if (!clean.length) return []
  await tx.insert(labels).values(clean.map((name) => ({ workspaceId, name }))).onDuplicateKeyUpdate({ set: { name: sql`name` } })
  const rows = await tx.select({ id: labels.id }).from(labels).where(and(eq(labels.workspaceId, workspaceId), inArray(labels.name, clean)))
  return rows.map((l) => l.id)
}
async function setLabels(tx: Tx, taskId: number, workspaceId: number, names: string[]) {
  await tx.delete(taskLabels).where(eq(taskLabels.taskId, taskId))
  const ids = await labelIds(tx, workspaceId, names)
  if (ids.length) await tx.insert(taskLabels).values(ids.map((labelId) => ({ taskId, labelId })))
}
async function setBacklogLabels(tx: Tx, backlogItemId: number, workspaceId: number, names: string[]) {
  await tx.delete(backlogLabels).where(eq(backlogLabels.backlogItemId, backlogItemId))
  const ids = await labelIds(tx, workspaceId, names)
  if (ids.length) await tx.insert(backlogLabels).values(ids.map((labelId) => ({ backlogItemId, labelId })))
}

async function backlogWithLabels<T extends { id: number }>(rows: T[]) {
  const ids = rows.map((r) => r.id)
  const links = ids.length
    ? await db
        .select({ itemId: backlogLabels.backlogItemId, name: labels.name })
        .from(backlogLabels)
        .innerJoin(labels, eq(labels.id, backlogLabels.labelId))
        .where(inArray(backlogLabels.backlogItemId, ids))
    : []
  return rows.map((r) => ({ ...r, labels: links.filter((l) => l.itemId === r.id).map((l) => l.name) }))
}

type BacklogInput = typeof backlogItems.$inferInsert

export const backlogRepo = {
  async byProject(projectId: number) {
    return backlogWithLabels(await db.select().from(backlogItems).where(eq(backlogItems.projectId, projectId)))
  },
  async get(id: number) {
    const [row] = await db.select().from(backlogItems).where(eq(backlogItems.id, id))
    return row ? (await backlogWithLabels([row]))[0] : undefined
  },
  async create(input: Omit<BacklogInput, 'id'>, labelNames: string[], workspaceId: number) {
    const id = await db.transaction(async (tx) => {
      const [{ insertId }] = await tx.insert(backlogItems).values(input)
      await setBacklogLabels(tx, insertId, workspaceId, labelNames)
      return insertId
    })
    return (await backlogRepo.get(id))!
  },
  async update(id: number, patch: Partial<BacklogInput>, labelNames: string[] | undefined, workspaceId: number) {
    await db.transaction(async (tx) => {
      if (Object.keys(patch).length) await tx.update(backlogItems).set(patch).where(eq(backlogItems.id, id))
      if (labelNames) await setBacklogLabels(tx, id, workspaceId, labelNames)
    })
    return (await backlogRepo.get(id))!
  },
  async remove(id: number) {
    await db.transaction(async (tx) => {
      await tx.delete(subtasks).where(eq(subtasks.backlogItemId, id))
      await tx.delete(backlogLabels).where(eq(backlogLabels.backlogItemId, id))
      await tx.delete(backlogItems).where(eq(backlogItems.id, id))
    })
  },
  // Becomes a Todo task; labels and subtasks come along, the item disappears.
  async moveToTask(id: number, workspaceId: number) {
    const item = (await backlogRepo.get(id))!
    const taskId = await db.transaction(async (tx) => {
      const { id: _id, labels: names, state: _s, ...fields } = item
      const [{ insertId }] = await tx.insert(tasks).values({ ...fields, status: 'todo', position: await endPosition(tx, fields.projectId, 'todo') })
      await setLabels(tx, insertId, workspaceId, names)
      await tx.update(subtasks).set({ taskId: insertId, backlogItemId: null }).where(eq(subtasks.backlogItemId, id))
      await tx.delete(backlogLabels).where(eq(backlogLabels.backlogItemId, id))
      await tx.delete(backlogItems).where(eq(backlogItems.id, id))
      return insertId
    })
    return (await taskRepo.get(taskId))!
  },
}

type Parent = { taskId: number } | { backlogItemId: number }
const parentWhere = (p: Parent) => ('taskId' in p ? eq(subtasks.taskId, p.taskId) : eq(subtasks.backlogItemId, p.backlogItemId))

export const subtaskRepo = {
  list: (p: Parent) => db.select().from(subtasks).where(parentWhere(p)).orderBy(subtasks.id),
  async get(id: number) {
    return (await db.select().from(subtasks).where(eq(subtasks.id, id)))[0]
  },
  async create(p: Parent, title: string) {
    const [{ insertId }] = await db.insert(subtasks).values({ ...p, title })
    return (await subtaskRepo.get(insertId))!
  },
  async update(id: number, patch: { title?: string; status?: 'pending' | 'done' }) {
    if (Object.keys(patch).length) await db.update(subtasks).set(patch).where(eq(subtasks.id, id))
    return (await subtaskRepo.get(id))!
  },
  remove: (id: number) => db.delete(subtasks).where(eq(subtasks.id, id)),
}

export const commentRepo = {
  list: (taskId: number) =>
    db
      .select({ id: comments.id, body: comments.body, createdAt: comments.createdAt, userId: users.id, userName: users.name, userEmail: users.email, avatarUrl: users.avatarUrl })
      .from(comments)
      .innerJoin(users, eq(users.id, comments.userId))
      .where(eq(comments.taskId, taskId))
      .orderBy(comments.id),
  add: (taskId: number, projectId: number, userId: number, body: string) =>
    db.transaction(async (tx) => {
      const [{ insertId }] = await tx.insert(comments).values({ taskId, userId, body })
      await tx.insert(activities).values({ projectId, taskId, actorId: userId, type: 'comment_added', meta: { commentId: insertId } })
    }),
}

export const activityRepo = {
  byProject: (projectId: number) =>
    db
      .select({ id: activities.id, type: activities.type, meta: activities.meta, createdAt: activities.createdAt, taskId: activities.taskId, taskTitle: tasks.title, actorName: users.name, actorEmail: users.email })
      .from(activities)
      .innerJoin(users, eq(users.id, activities.actorId))
      .leftJoin(tasks, eq(tasks.id, activities.taskId))
      .where(eq(activities.projectId, projectId))
      .orderBy(desc(activities.id))
      .limit(100),
}

export const inviteRepo = {
  async byCode(code: string) {
    const [row] = await db
      .select({ id: invitations.id, accessAll: invitations.accessAll, workspaceId: invitations.workspaceId, email: invitations.email, status: invitations.status, expiresAt: invitations.expiresAt, workspaceName: workspaces.name })
      .from(invitations)
      .innerJoin(workspaces, eq(workspaces.id, invitations.workspaceId))
      .where(eq(invitations.code, code))
    return row
  },
  pending: (workspaceId: number) =>
    db
      .select({ id: invitations.id, email: invitations.email, expiresAt: invitations.expiresAt, accessAll: invitations.accessAll })
      .from(invitations)
      .where(and(eq(invitations.workspaceId, workspaceId), eq(invitations.status, 'pending'))),
  // A new invite for the same email replaces the old pending one.
  create: (v: { workspaceId: number; email: string; code: string; expiresAt: Date; invitedBy: number }, projectIds: number[] | null) =>
    db.transaction(async (tx) => {
      const old = await tx.select({ id: invitations.id }).from(invitations).where(and(eq(invitations.workspaceId, v.workspaceId), eq(invitations.email, v.email), eq(invitations.status, 'pending')))
      if (old.length) await tx.delete(invitationProjects).where(inArray(invitationProjects.invitationId, old.map((o) => o.id)))
      await tx.delete(invitations).where(and(eq(invitations.workspaceId, v.workspaceId), eq(invitations.email, v.email), eq(invitations.status, 'pending')))
      const [{ insertId }] = await tx.insert(invitations).values({ ...v, accessAll: projectIds === null })
      if (projectIds?.length) await tx.insert(invitationProjects).values(projectIds.map((projectId) => ({ invitationId: insertId, projectId })))
    }),
  revoke: (id: number, workspaceId: number) =>
    db.delete(invitations).where(and(eq(invitations.id, id), eq(invitations.workspaceId, workspaceId), eq(invitations.status, 'pending'))),
  // Marks the invite used, adds the member and notifies the admins; fails if the user is already in that workspace.
  accept: (inv: { id: number; workspaceId: number; accessAll: boolean }, userId: number) =>
    db.transaction(async (tx) => {
      await tx.insert(workspaceMembers).values({ workspaceId: inv.workspaceId, userId, role: 'member', accessAll: inv.accessAll })
      const granted = await tx.select({ projectId: invitationProjects.projectId }).from(invitationProjects).where(eq(invitationProjects.invitationId, inv.id))
      if (granted.length) await tx.insert(projectMembers).values(granted.map((g) => ({ projectId: g.projectId, userId })))
      await tx.update(invitations).set({ status: 'accepted' }).where(eq(invitations.id, inv.id))
      // Tell the workspace's admins (inbox only) that the invitation was used.
      const [joined] = await tx.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, userId))
      const admins = await tx.select({ userId: workspaceMembers.userId }).from(workspaceMembers).where(and(eq(workspaceMembers.workspaceId, inv.workspaceId), eq(workspaceMembers.role, 'admin'), ne(workspaceMembers.userId, userId)))
      if (admins.length) {
        await tx.insert(notifications).values(admins.map((a) => ({ workspaceId: inv.workspaceId, userId: a.userId, actorId: userId, type: 'member_joined' as const, title: 'New member joined', body: `${joined?.name ?? joined?.email} accepted the invitation and joined the workspace.` })))
      }
    }),
}

export const memberRepo = {
  setRole: (workspaceId: number, userId: number, role: 'admin' | 'member') =>
    db.update(workspaceMembers).set({ role }).where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId))),
  remove: (workspaceId: number, userId: number) =>
    db.transaction(async (tx) => {
      await tx.delete(workspaceMembers).where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)))
      // or the token would come back to life if the user is invited again
      await tx.delete(apiTokens).where(and(eq(apiTokens.userId, userId), eq(apiTokens.workspaceId, workspaceId)))
      // only this workspace's projects: the user may still belong to others
      const projectIds = (await tx.select({ id: projects.id }).from(projects).where(eq(projects.workspaceId, workspaceId))).map((r) => r.id)
      if (!projectIds.length) return
      await tx.delete(projectMembers).where(and(eq(projectMembers.userId, userId), inArray(projectMembers.projectId, projectIds)))
      await tx.update(tasks).set({ assigneeId: null }).where(and(eq(tasks.assigneeId, userId), inArray(tasks.projectId, projectIds)))
      await tx.update(backlogItems).set({ assigneeId: null }).where(and(eq(backlogItems.assigneeId, userId), inArray(backlogItems.projectId, projectIds)))
    }),
}

// Keeps the users row (comments/activity still reference it) but strips personal data.
export async function anonymizeUser(userId: number) {
  for (const w of await workspaceRepo.forUser(userId)) await memberRepo.remove(w.id, userId)
  await db.delete(notifications).where(eq(notifications.userId, userId))
  await db.delete(apiTokens).where(eq(apiTokens.userId, userId))
  await db.update(users).set({ clerkUserId: `deleted-${userId}`, email: `deleted-${userId}@deleted.invalid`, name: 'Deleted user', avatarUrl: null }).where(eq(users.id, userId))
}

export const profileRepo = {
  setName: (userId: number, name: string) => db.update(users).set({ name }).where(eq(users.id, userId)),
  setEmailNotifications: (userId: number, on: boolean) => db.update(users).set({ emailNotifications: on }).where(eq(users.id, userId)),
  setAvatar: (userId: number, avatarUrl: string) => db.update(users).set({ avatarUrl }).where(eq(users.id, userId)),
}

const docAuthor = { authorName: users.name, authorEmail: users.email }

export const docRepo = {
  list: (projectId: number) =>
    db
      .select({ id: documents.id, title: documents.title, updatedAt: documents.updatedAt, ...docAuthor })
      .from(documents)
      .innerJoin(users, eq(users.id, documents.createdBy))
      .where(eq(documents.projectId, projectId))
      .orderBy(desc(documents.updatedAt)),
  async get(id: number) {
    return (await db.select({ ...getTableColumns(documents), ...docAuthor }).from(documents).innerJoin(users, eq(users.id, documents.createdBy)).where(eq(documents.id, id)))[0]
  },
  async create(v: { projectId: number; title: string; content: string; createdBy: number }) {
    const [{ insertId }] = await db.insert(documents).values(v)
    return (await docRepo.get(insertId))!
  },
  async update(id: number, patch: { title?: string; content?: string }) {
    if (Object.keys(patch).length) await db.update(documents).set(patch).where(eq(documents.id, id))
    return (await docRepo.get(id))!
  },
  remove: (id: number) => db.delete(documents).where(eq(documents.id, id)),
}

export type NewNotification = { workspaceId: number; userId: number; actorId: number; type: 'task_assigned' | 'mention' | 'status_changed' | 'backlog_moved' | 'project_removed'; title: string; body: string; taskId?: number }

export const notificationRepo = {
  add: (rows: NewNotification[]) => (rows.length ? db.insert(notifications).values(rows) : Promise.resolve()),
  // Newest 100 of the recipient's own notifications.
  list: (userId: number, workspaceId: number) =>
    db
      .select({ id: notifications.id, type: notifications.type, title: notifications.title, body: notifications.body, taskId: notifications.taskId, readAt: notifications.readAt, createdAt: notifications.createdAt, actorName: users.name, actorEmail: users.email })
      .from(notifications)
      .leftJoin(users, eq(users.id, notifications.actorId))
      .where(and(eq(notifications.userId, userId), eq(notifications.workspaceId, workspaceId)))
      .orderBy(desc(notifications.id))
      .limit(100),
  async unreadCount(userId: number, workspaceId: number) {
    const [row] = await db.select({ n: sql<number>`count(*)` }).from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.workspaceId, workspaceId), isNull(notifications.readAt)))
    return Number(row!.n)
  },
  markRead: (id: number, userId: number) => db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.id, id), eq(notifications.userId, userId), isNull(notifications.readAt))),
  markAllRead: (userId: number, workspaceId: number) => db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, userId), eq(notifications.workspaceId, workspaceId), isNull(notifications.readAt))),
  clear: (userId: number, workspaceId: number) => db.delete(notifications).where(and(eq(notifications.userId, userId), eq(notifications.workspaceId, workspaceId))),
}

export const tokenRepo = {
  list: (userId: number, workspaceId: number) =>
    db
      .select({ id: apiTokens.id, name: apiTokens.name, createdAt: apiTokens.createdAt, expiresAt: apiTokens.expiresAt })
      .from(apiTokens)
      .where(and(eq(apiTokens.userId, userId), eq(apiTokens.workspaceId, workspaceId)))
      .orderBy(desc(apiTokens.id)),
  add: (row: typeof apiTokens.$inferInsert) => db.insert(apiTokens).values(row),
  remove: (id: number, userId: number) => db.delete(apiTokens).where(and(eq(apiTokens.id, id), eq(apiTokens.userId, userId))),
  // The owner of a live token: not expired, and still a member of the token's workspace.
  async owner(tokenHash: string) {
    const [row] = await db
      .select({ clerkUserId: users.clerkUserId, workspaceId: apiTokens.workspaceId, expiresAt: apiTokens.expiresAt })
      .from(apiTokens)
      .innerJoin(users, eq(users.id, apiTokens.userId))
      .innerJoin(workspaceMembers, and(eq(workspaceMembers.userId, apiTokens.userId), eq(workspaceMembers.workspaceId, apiTokens.workspaceId)))
      .where(eq(apiTokens.tokenHash, tokenHash))
    return row && row.expiresAt > new Date() ? row : undefined
  },
}
