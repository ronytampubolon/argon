import { sql } from 'drizzle-orm'
import { db } from './infrastructure/db/client'

// Deletes everything a test workspace owns (tests run against the real DATABASE_URL).
export async function cleanupWorkspace(wsId: number) {
  const p = sql`(select id from projects where workspace_id = ${wsId})`
  const t = sql`(select id from tasks where project_id in ${p})`
  const b = sql`(select id from backlog_items where project_id in ${p})`
  for (const q of [
    sql`delete from api_tokens where workspace_id = ${wsId}`,
    sql`delete from notifications where workspace_id = ${wsId}`,
    sql`delete from subtasks where task_id in ${t} or backlog_item_id in ${b}`,
    sql`delete from comments where task_id in ${t}`,
    sql`delete from task_labels where task_id in ${t}`,
    sql`delete from backlog_labels where backlog_item_id in ${b}`,
    sql`delete from backlog_items where project_id in ${p}`,
    sql`delete from tasks where project_id in ${p}`,
    sql`delete from activities where project_id in ${p}`,
    sql`delete from documents where project_id in ${p}`,
    sql`delete from project_members where project_id in ${p}`,
    sql`delete from projects where workspace_id = ${wsId}`,
    sql`delete from folders where workspace_id = ${wsId}`,
    sql`delete from labels where workspace_id = ${wsId}`,
    sql`delete from invitation_projects where invitation_id in (select id from invitations where workspace_id = ${wsId})`,
    sql`delete from invitations where workspace_id = ${wsId}`,
    sql`delete from workspace_members where workspace_id = ${wsId}`,
    sql`delete from workspaces where id = ${wsId}`,
  ])
    await db.execute(q)
}
