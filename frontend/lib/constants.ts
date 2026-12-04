// Shared by server and client code (lib/api.ts is server-only).
export const STATUSES = ["todo", "in_progress", "in_review", "done"] as const;
export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type Status = (typeof STATUSES)[number];
export type Member = { id: number; name: string | null; email: string; avatarUrl: string | null; role: string; accessAll: boolean; joinedAt: string };
export type Task = {
  id: number;
  projectId: number;
  title: string;
  description: string | null;
  status: Status;
  assigneeId: number | null;
  priority: (typeof PRIORITIES)[number];
  startDate: string | null;
  dueDate: string | null;
  labels: string[];
};
export const STATUS_LABEL: Record<Status, string> = { todo: "Todo", in_progress: "In Progress", in_review: "In Review", done: "Done" };

// Workspace profile choices (the API stores the value, the page shows the label).
export const WORKSPACE_SIZES = [{ value: "1-10", label: "1–10 people" }, { value: "10-100", label: "10–100 people" }, { value: "100+", label: "100+ people" }];
export const WORKSPACE_TYPES = [{ value: "crm", label: "CRM" }, { value: "productivity", label: "Productivity" }, { value: "finance", label: "Finance" }, { value: "ai_automation", label: "AI / Automation" }];

// "A" and "A / B" labels for every folder, parents first; used by the folder pickers.
export function folderOptions(folders: { id: number; parentId: number | null; name: string }[]) {
  const top = folders.filter((f) => f.parentId === null);
  return top.flatMap((f) => [{ id: f.id, label: f.name }, ...folders.filter((c) => c.parentId === f.id).map((c) => ({ id: c.id, label: `${f.name} / ${c.name}` }))]);
}
