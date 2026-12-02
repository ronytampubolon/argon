import "server-only";
import { api, type Workspace } from "./api";

// api() syncs a new Clerk user and redirects to /onboarding when there is no workspace.
export const getWorkspace = () => api<Workspace>("/workspaces/current");
