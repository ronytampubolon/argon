import "server-only";
import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

// Which workspace the user is looking at; sent to the API as x-workspace-id (it falls back to their oldest one).
export const WORKSPACE_COOKIE = "argon_ws";

export class ApiError extends Error {
  constructor(public status: number, path: string, public detail?: string) {
    super(`API ${status} ${path}${detail ? `: ${detail}` : ""}`);
  }
}

// Server-only: the browser never talks to the backend directly.
export async function api<T>(path: string, init: RequestInit = {}, synced = false): Promise<T> {
  const token = await (await auth()).getToken(); // null on public pages (invitation accept)
  const workspaceId = (await cookies()).get(WORKSPACE_COOKIE)?.value;
  const res = await fetch(`${process.env.API_URL}/api${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      // FormData sets its own multipart boundary
      ...(typeof init.body === "string" ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
      ...(workspaceId ? { "x-workspace-id": workspaceId } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    const detail = await res.json().then((b: { error?: string }) => b.error, () => undefined);
    // First request after sign-up: the Clerk user isn't in our DB yet. Layout and page fetch in
    // parallel, so every call must cope: sync once (idempotent upsert) and retry.
    if (res.status === 409 && !synced && detail?.startsWith("User not synced")) {
      await api("/auth/sync", { method: "POST" }, true);
      return api<T>(path, init, true);
    }
    if (res.status === 401) await auth.protect(); // no valid session: redirects to sign-in (public pages never get a 401)
    if (res.status === 403 && detail === "No workspace") redirect("/onboarding");
    throw new ApiError(res.status, path, detail);
  }
  // 201/204 answers carry no body (e.g. sending an invitation), so only parse what is there.
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export * from "./constants"; // shared with client components (this file is server-only)
import type { Status, Task } from "./constants";
export type WorkspaceSummary = { id: number; name: string; role: "admin" | "member" };
export type Workspace = { id: number; name: string; description: string | null; iconUrl: string | null; size: string | null; type: string | null; role: "admin" | "member" };
export type Me = { id: number; name: string | null; email: string; avatarUrl: string | null; emailNotifications: boolean; role: Workspace["role"] };
export type ApiToken = { id: number; name: string; createdAt: string; expiresAt: string };
export type Invitation = { id: number; email: string; expiresAt: string; accessAll: boolean };
export type DocSummary = { id: number; title: string; updatedAt: string; authorName: string | null; authorEmail: string };
export type Doc = DocSummary & { projectId: number; content: string };
export type Folder = { id: number; parentId: number | null; name: string };
export type Project = { id: number; name: string; folderId: number | null; key: string | null; description: string | null };
export type Subtask = { id: number; title: string; status: "pending" | "done" };
export type Comment = { id: number; body: string; createdAt: string; userName: string | null; userEmail: string };
export type BacklogItem = Omit<Task, "status"> & { state: "planned" | "archived" };
export type Activity = {
  id: number;
  type: "project_created" | "status_changed" | "comment_added";
  meta: { from?: string; to?: Status } | null;
  createdAt: string;
  taskId: number | null;
  taskTitle: string | null;
  actorName: string | null;
  actorEmail: string;
};

export type AppNotification = { id: number; type: "workspace_created" | "task_assigned" | "mention" | "status_changed" | "backlog_moved" | "member_joined" | "project_removed"; title: string; body: string; taskId: number | null; readAt: string | null; createdAt: string; actorName: string | null; actorEmail: string | null };
