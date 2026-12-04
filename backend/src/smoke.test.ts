import { expect, test } from 'bun:test'
import { eq, sql } from 'drizzle-orm'
import { cleanupWorkspace } from './test-utils'
import { weekStats } from './application/week-stats'
import { db } from './infrastructure/db/client'
import { users } from './infrastructure/db/schema'
import { activityRepo, backlogRepo, commentRepo, docRepo, inviteRepo, memberRepo, projectRepo, subtaskRepo, taskRepo, userRepo, workspaceRepo } from './infrastructure/repositories'

// Runs against the real DATABASE_URL; cleans up the rows it creates.
test('workspace → project → task → status change → week stats', async () => {
  const user = await userRepo.upsert({ clerkUserId: 'test_smoke', email: 't@example.com', name: 'T', avatarUrl: null })
  const wsId = await workspaceRepo.create('Smoke', user.id)
  try {
    expect((await workspaceRepo.membership(user.id))?.role).toBe('admin')
    const pid = await projectRepo.create(wsId, user.id, 'P')
    const task = await taskRepo.create({ projectId: pid, title: 'x', assigneeId: user.id, createdBy: user.id }, ['a', 'a', 'b'], wsId)
    expect(task.labels.sort()).toEqual(['a', 'b'])
    await taskRepo.setStatus(task.id, pid, user.id, 'todo', 'done')
    const today = (await weekStats(user.id, wsId))[new Date().getDay()]!
    expect(today.counts).toEqual({ done: 1 })
    expect((await taskRepo.mine(user.id, wsId)).length).toBe(1)

    // backlog → task keeps labels + subtasks, defaults to todo, removes the item
    const item = await backlogRepo.create({ projectId: pid, title: 'idea', createdBy: user.id }, ['x'], wsId)
    await subtaskRepo.create({ backlogItemId: item.id }, 'sub')
    const moved = await backlogRepo.moveToTask(item.id, wsId)
    expect(moved.status).toBe('todo')
    expect(moved.labels).toEqual(['x'])
    expect((await subtaskRepo.list({ taskId: moved.id })).map((s) => s.title)).toEqual(['sub'])
    expect(await backlogRepo.get(item.id)).toBeUndefined()

    // invite → accept adds a member; accepted invites are no longer pending; removal unassigns tasks
    const invitee = await userRepo.upsert({ clerkUserId: 'test_smoke_2', email: 'i@example.com', name: 'I', avatarUrl: null })
    try {
      await inviteRepo.create({ workspaceId: wsId, email: 'i@example.com', code: 'smokecode', expiresAt: new Date(Date.now() + 1e5), invitedBy: user.id }, [pid])
      const inv = (await inviteRepo.byCode('smokecode'))!
      expect(inv.status).toBe('pending')
      await inviteRepo.accept(inv, invitee.id)
      expect((await inviteRepo.byCode('smokecode'))!.status).toBe('accepted')
      expect((await inviteRepo.pending(wsId)).length).toBe(0)
      expect((await workspaceRepo.members(wsId)).length).toBe(2)
      expect((await workspaceRepo.members(wsId)).find((m) => m.id === invitee.id)?.accessAll).toBe(false)
      expect((await projectRepo.listFor(wsId, invitee.id)).map((p) => p.id)).toEqual([pid])
      await memberRepo.remove(wsId, invitee.id)
      expect((await workspaceRepo.members(wsId)).length).toBe(1)
      const doc = await docRepo.create({ projectId: pid, title: 'd', content: '{"type":"doc"}', createdBy: user.id })
      expect((await docRepo.list(pid)).length).toBe(1)
      await docRepo.remove(doc.id)

      // project deletion clears its documents/activities/members; the other project is untouched
      const p2 = await projectRepo.create(wsId, user.id, 'P2')
      await docRepo.create({ projectId: p2, title: 'x', content: '{"type":"doc"}', createdBy: user.id })
      await projectRepo.remove(p2)
      expect(await projectRepo.get(p2)).toBeUndefined()
      expect(await docRepo.list(p2)).toEqual([])
      expect(await projectRepo.get(pid)).toBeDefined()
    } finally {
      await db.execute(sql`delete from invitation_projects where invitation_id in (select id from invitations where workspace_id = ${wsId})`)
      await db.execute(sql`delete from invitations where workspace_id = ${wsId}`)
      await db.delete(users).where(eq(users.id, invitee.id))
    }

    await commentRepo.add(task.id, pid, user.id, 'hi')
    const types = (await activityRepo.byProject(pid)).map((a) => a.type).sort()
    expect(types).toEqual(['comment_added', 'project_created', 'status_changed'])
  } finally {
    await cleanupWorkspace(wsId)
    await db.delete(users).where(eq(users.id, user.id))
  }
})
