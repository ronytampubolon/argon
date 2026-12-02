import { backlogRepo, projectRepo, taskRepo, workspaceRepo } from '../../infrastructure/repositories'

// Ids from the URL must belong to the caller's workspace.
type Ctx = { get: ((k: 'workspace') => { id: number; role: string; accessAll: boolean }) & ((k: 'user') => { id: number }) }

// Admins and "all projects" members see every project; the others only those they were given.
export const seesAllProjects = (w: { role: string; accessAll: boolean }) => w.role === 'admin' || w.accessAll

export const idParam = (v: string) => (/^\d+$/.test(v) ? Number(v) : 0)

export async function ownProject(c: Ctx, id: number) {
  const p = await projectRepo.get(id)
  const w = c.get('workspace')
  if (!p || p.workspaceId !== w.id) return undefined
  return seesAllProjects(w) || (await projectRepo.hasMember(p.id, c.get('user').id)) ? p : undefined
}
export async function ownTask(c: Ctx, id: number) {
  const t = await taskRepo.get(id)
  return t && (await ownProject(c, t.projectId)) ? t : undefined
}
export async function ownBacklog(c: Ctx, id: number) {
  const b = await backlogRepo.get(id)
  return b && (await ownProject(c, b.projectId)) ? b : undefined
}

// Assignee must be a member of the caller's workspace.
export async function validAssignee(workspaceId: number, assigneeId?: number | null) {
  return assigneeId == null || (await workspaceRepo.members(workspaceId)).some((m) => m.id === assigneeId)
}
