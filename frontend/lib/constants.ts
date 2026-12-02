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
