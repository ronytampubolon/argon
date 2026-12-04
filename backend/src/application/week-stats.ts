import { taskRepo } from '../infrastructure/repositories'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// Per day of the current week (Sun..Sat): how many of the user's tasks moved into each status.
// shortcut: uses server timezone, store a per-user timezone when users span zones.
export async function weekStats(userId: number, workspaceId: number, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay())
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7)
  const days = DAYS.map((day, i) => ({
    day,
    date: new Date(start.getFullYear(), start.getMonth(), start.getDate() + i).toLocaleDateString('sv'),
    counts: {} as Record<string, number>,
  }))
  for (const { at, meta } of await taskRepo.statusChanges(userId, workspaceId, start, end)) {
    const to = (meta as { to?: string } | null)?.to
    if (to) days[at.getDay()]!.counts[to] = (days[at.getDay()]!.counts[to] ?? 0) + 1
  }
  return days
}
