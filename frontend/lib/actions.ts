"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { api, ApiError, WORKSPACE_COOKIE, type Project, type Status, type Task } from "./api";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const orNull = (v: string) => v || null;
// Redirect targets carry ?toast=…; <ToastFromUrl/> in the app layout shows it once and strips it.
const withToast = (path: string, msg: string) => `${path}${path.includes("?") ? "&" : "?"}toast=${encodeURIComponent(msg)}`;

function taskPayload(f: FormData) {
  return {
    title: str(f, "title"),
    description: orNull(str(f, "description")),
    priority: str(f, "priority") || "medium",
    assigneeId: /^\d+$/.test(str(f, "assigneeId")) ? Number(str(f, "assigneeId")) : null,
    startDate: orNull(str(f, "startDate")),
    dueDate: orNull(str(f, "dueDate")),
    labels: str(f, "labels").split(",").map((s) => s.trim()).filter(Boolean),
  };
}

async function setActiveWorkspace(id: number) {
  (await cookies()).set(WORKSPACE_COOKIE, String(id), { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
}

export async function switchWorkspace(id: number) {
  await setActiveWorkspace(id);
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function createWorkspace(f: FormData) {
  await api("/auth/sync", { method: "POST" });
  const w = await api<{ id: number }>("/workspaces", { method: "POST", body: JSON.stringify({ name: str(f, "name"), description: str(f, "description"), size: str(f, "size"), type: str(f, "type") }) });
  await setActiveWorkspace(w.id);
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function updateWorkspace(f: FormData) {
  const back = "/settings/workspace";
  await orBack(back, () => api("/workspaces/current", { method: "PATCH", body: JSON.stringify({ name: str(f, "name"), description: str(f, "description"), size: str(f, "size"), type: str(f, "type"), iconUrl: str(f, "iconUrl") }) }));
  revalidatePath("/", "layout");
  redirect(withToast(back, "Workspace updated"));
}

// An existing account accepting an invitation to another workspace (the API checks the email matches).
export async function joinWorkspace(code: string) {
  const w = await orBack(`/invitation/accept/${code}`, () => api<{ id: number; name: string }>(`/invitations/${code}/join`, { method: "POST" }));
  await setActiveWorkspace(w.id);
  revalidatePath("/", "layout");
  redirect(withToast("/dashboard", `Joined ${w.name}`));
}

// Folder pickers send "none" for "no folder".
const folderId = (f: FormData) => (str(f, "folderId") && str(f, "folderId") !== "none" ? Number(str(f, "folderId")) : null);

export async function createProject(f: FormData) {
  const p = await orBack("/projects", () => api<Project>("/projects", {
    method: "POST",
    body: JSON.stringify({ name: str(f, "name"), ...(str(f, "key") && { key: str(f, "key") }), ...(folderId(f) && { folderId: folderId(f) }) }),
  }));
  revalidatePath("/", "layout");
  redirect(`/projects/${p.id}`);
}

export async function createTask(projectId: number, f: FormData) {
  await api(`/projects/${projectId}/tasks`, { method: "POST", body: JSON.stringify({ ...taskPayload(f), ...(str(f, "status") && { status: str(f, "status") }) }) });
  revalidatePath(`/projects/${projectId}`);
}

export async function updateTask(id: number, f: FormData) {
  const t = await api<Task>(`/tasks/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ ...taskPayload(f), status: str(f, "status") }),
  });
  revalidatePath("/", "layout");
  redirect(withToast(`/projects/${t.projectId}`, "Task updated"));
}

// Task detail page: saves in place (the client shows the toast), no redirect.
export type TaskValues = {
  title: string;
  description: string;
  status: Status;
  priority: string;
  assigneeId: string; // "" or "none" = unassigned
  labels: string; // comma separated
  startDate: string;
  dueDate: string;
};

export async function saveTask(id: number, v: TaskValues) {
  const f = new FormData();
  for (const [k, val] of Object.entries(v)) f.set(k, val);
  await api(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify({ ...taskPayload(f), status: v.status }) });
  revalidatePath("/", "layout");
}

export async function setStatus(id: number, status: Status) {
  await api(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
  revalidatePath("/", "layout");
}

export async function deleteTask(id: number, projectId: number) {
  await api(`/tasks/${id}`, { method: "DELETE" });
  revalidatePath("/", "layout");
  redirect(withToast(`/projects/${projectId}`, "Task deleted"));
}

// --- subtasks, comments, backlog (Phase 2)
type Parent = "tasks" | "backlog";

export async function addSubtask(parent: Parent, id: number, f: FormData) {
  await api(`/${parent}/${id}/subtasks`, { method: "POST", body: JSON.stringify({ title: str(f, "title") }) });
  revalidatePath("/", "layout");
}

export async function toggleSubtask(id: number, done: boolean) {
  await api(`/subtasks/${id}`, { method: "PATCH", body: JSON.stringify({ status: done ? "done" : "pending" }) });
  revalidatePath("/", "layout");
}

export async function deleteSubtask(id: number) {
  await api(`/subtasks/${id}`, { method: "DELETE" });
  revalidatePath("/", "layout");
}

export async function addComment(taskId: number, f: FormData) {
  await api(`/tasks/${taskId}/comments`, { method: "POST", body: JSON.stringify({ body: str(f, "body") }) });
  revalidatePath("/", "layout");
}

export async function openNotification(id: number, tab: string) {
  await api(`/notifications/${id}/read`, { method: "POST" });
  revalidatePath("/", "layout");
  redirect(`/inbox?tab=${tab}&id=${id}`);
}

export async function markAllRead() {
  await api("/notifications/read-all", { method: "POST" });
  revalidatePath("/", "layout");
  redirect(withToast("/inbox", "All notifications marked as read"));
}

export async function clearNotifications() {
  await api("/notifications", { method: "DELETE" });
  revalidatePath("/", "layout");
  redirect(withToast("/inbox", "Inbox cleared"));
}

export async function createBacklogItem(projectId: number, f: FormData) {
  await api(`/projects/${projectId}/backlog`, { method: "POST", body: JSON.stringify(taskPayload(f)) });
  revalidatePath("/", "layout");
}

export async function updateBacklogItem(id: number, projectId: number, f: FormData) {
  await api(`/backlog/${id}`, { method: "PATCH", body: JSON.stringify(taskPayload(f)) });
  revalidatePath("/", "layout");
  redirect(withToast(`/projects/${projectId}/backlog`, "Backlog item updated"));
}

export async function setBacklogState(id: number, state: "planned" | "archived") {
  await api(`/backlog/${id}`, { method: "PATCH", body: JSON.stringify({ state }) });
  revalidatePath("/", "layout");
}

export async function deleteBacklogItem(id: number, projectId: number) {
  await api(`/backlog/${id}`, { method: "DELETE" });
  revalidatePath("/", "layout");
  redirect(withToast(`/projects/${projectId}/backlog`, "Backlog item deleted"));
}

export async function moveBacklogToTask(id: number) {
  const t = await api<Task>(`/backlog/${id}/move-to-task`, { method: "POST" });
  revalidatePath("/", "layout");
  redirect(withToast(`/projects/${t.projectId}`, "Moved to tasks"));
}

// --- invites, members, profile, docs (Phase 3)
// Form errors come back as ?error=... because these forms have no client-side state.
async function orBack<T>(back: string, fn: () => Promise<T>) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ApiError && e.detail) redirect(`${back}?error=${encodeURIComponent(e.detail)}`);
    throw e;
  }
}

export async function inviteMember(f: FormData) {
  // access=selected sends the checked project ids; otherwise the field is omitted (= all projects)
  const projectIds = str(f, "access") === "selected" ? f.getAll("projectIds").map(Number) : undefined;
  // `back` lets the project settings page reuse this action; only same-site paths are accepted
  const raw = str(f, "back");
  const back = /^\/[A-Za-z0-9/_-]*$/.test(raw) && !raw.startsWith("//") ? raw : "/members";
  await orBack(back, () => api("/workspaces/invitations", { method: "POST", body: JSON.stringify({ email: str(f, "email"), projectIds }) }));
  revalidatePath(back);
  redirect(withToast(back, "Invitation sent"));
}

export async function revokeInvitation(id: number) {
  await api(`/workspaces/invitations/${id}`, { method: "DELETE" });
  revalidatePath("/members");
  redirect(withToast("/members", "Invitation revoked"));
}

export async function setMemberRole(userId: number, role: string) {
  await api(`/workspaces/members/${userId}`, { method: "PATCH", body: JSON.stringify({ role }) });
  revalidatePath("/members");
}

export async function removeMember(userId: number) {
  await api(`/workspaces/members/${userId}`, { method: "DELETE" });
  revalidatePath("/", "layout");
  redirect(withToast("/members", "Member removed"));
}

export async function acceptInvitation(code: string, f: FormData) {
  const back = `/invitation/accept/${code}`;
  const { ticket } = await orBack(back, () =>
    api<{ ticket: string }>(`/invitations/${code}/accept`, {
      method: "POST",
      body: JSON.stringify({ name: str(f, "name"), password: str(f, "password") }),
    }),
  );
  redirect(`/sign-in?__clerk_ticket=${encodeURIComponent(ticket)}`);
}

export async function updateName(f: FormData) {
  await api("/me/profile", { method: "PATCH", body: JSON.stringify({ name: str(f, "name") }) });
  revalidatePath("/", "layout");
  redirect(withToast("/settings/profile", "Profile updated"));
}

export async function updateEmailNotifications(f: FormData) {
  await api("/me/notifications", { method: "PATCH", body: JSON.stringify({ emailNotifications: f.get("emailNotifications") === "on" }) });
  revalidatePath("/", "layout");
  redirect(withToast("/settings/profile", "Notification settings saved"));
}

export async function uploadAvatar(f: FormData) {
  await orBack("/settings/profile", () => api("/me/avatar", { method: "POST", body: f }));
  revalidatePath("/", "layout");
  redirect(withToast("/settings/profile", "Avatar updated"));
}

export async function deleteAccount(f: FormData) {
  if (str(f, "confirm") !== "DELETE") redirect("/settings/profile?error=" + encodeURIComponent("Type DELETE to confirm"));
  await orBack("/settings/profile", () => api("/me", { method: "DELETE" }));
  redirect("/sign-in");
}

export async function createDoc(projectId: number, f: FormData) {
  const d = await api<{ id: number }>(`/projects/${projectId}/documents`, {
    method: "POST",
    body: JSON.stringify({ title: str(f, "title"), content: str(f, "content") }),
  });
  revalidatePath("/", "layout");
  redirect(withToast(`/documents/${d.id}`, "Document created"));
}

export async function updateDoc(id: number, f: FormData) {
  await api(`/documents/${id}`, { method: "PATCH", body: JSON.stringify({ title: str(f, "title"), content: str(f, "content") }) });
  revalidatePath("/", "layout");
}

export async function deleteDoc(id: number, projectId: number) {
  await api(`/documents/${id}`, { method: "DELETE" });
  revalidatePath("/", "layout");
  redirect(withToast(`/projects/${projectId}/docs`, "Document deleted"));
}

// Board drag-and-drop: `beforeId` = card the task was dropped before (null = end of column).
export async function moveTask(id: number, status: Status, beforeId: number | null) {
  await api(`/tasks/${id}/move`, { method: "PATCH", body: JSON.stringify({ status, beforeId }) });
  revalidatePath("/", "layout");
}

// --- project settings
export async function updateProject(id: number, f: FormData) {
  await orBack(`/projects/${id}/settings`, () => api(`/projects/${id}`, { method: "PATCH", body: JSON.stringify({ name: str(f, "name"), ...(str(f, "key") && { key: str(f, "key") }), folderId: folderId(f), description: str(f, "description") }) }));
  revalidatePath("/", "layout");
  redirect(withToast(`/projects/${id}/settings`, "Project updated"));
}

export async function createFolder(parentId: number | null, f: FormData) {
  await api("/folders", { method: "POST", body: JSON.stringify({ name: str(f, "name"), parentId }) });
  revalidatePath("/", "layout");
}

// Also deletes the folders inside it and all their projects, so land on the project list afterwards.
export async function deleteFolder(id: number) {
  await api(`/folders/${id}`, { method: "DELETE" });
  revalidatePath("/", "layout");
  redirect(withToast("/projects", "Folder deleted"));
}

export async function deleteProject(id: number) {
  await api(`/projects/${id}`, { method: "DELETE" });
  revalidatePath("/", "layout");
  redirect(withToast("/projects", "Project deleted"));
}

export async function removeProjectMember(projectId: number, userId: number, from: "settings" | "members" = "settings") {
  await api(`/projects/${projectId}/members/${userId}`, { method: "DELETE" });
  revalidatePath(`/projects/${projectId}/${from}`);
  redirect(withToast(`/projects/${projectId}/${from}`, "Member removed from project"));
}

// Returns the new token instead of redirecting: it must never end up in a URL.
export async function createToken(_: string, f: FormData) {
  const { token } = await api<{ token: string }>("/tokens", { method: "POST", body: JSON.stringify({ name: str(f, "name") }) });
  revalidatePath("/settings/tokens");
  return token;
}

export async function revokeToken(id: number) {
  await api(`/tokens/${id}`, { method: "DELETE" });
  revalidatePath("/settings/tokens");
  redirect(withToast("/settings/tokens", "Token revoked"));
}
