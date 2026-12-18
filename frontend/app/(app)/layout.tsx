import type { Metadata } from "next";
import { cache, Suspense } from "react";
import { ToastFromUrl } from "@/components/toast-from-url";
import { AppBreadcrumb } from "@/components/app-breadcrumb";
import { AppSidebar } from "@/components/app-sidebar";
import { Sidebar, SidebarContent, SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { TooltipProvider } from "@/components/ui/tooltip";
import { api, type Folder, type Me, type Project, type WorkspaceSummary } from "@/lib/api";
import { getWorkspace } from "@/lib/session";

// Signed-in pages are private; keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// The sidebar and the breadcrumb both need this; cache() makes it one set of requests per render.
const shellData = cache(() =>
  Promise.all([getWorkspace(), api<Project[]>("/projects"), api<Me>("/me"), api<{ count: number }>("/notifications/unread-count"), api<WorkspaceSummary[]>("/workspaces"), api<Folder[]>("/folders")]),
);
const names = (projects: Project[]) => projects.map(({ id, name, folderId }) => ({ id, name, folderId }));

async function Side() {
  const [workspace, projects, me, unread, workspaces, folders] = await shellData();
  return (
    <AppSidebar
      workspaceName={workspace.name}
      workspaceId={workspace.id}
      workspaceIcon={workspace.iconUrl}
      workspaces={workspaces}
      folders={folders}
      isAdmin={workspace.role === "admin"}
      user={{ name: me.name, email: me.email }}
      unread={unread.count}
      projects={names(projects)}
    />
  );
}

async function Crumbs() {
  const [workspace, projects] = await shellData();
  return <AppBreadcrumb workspace={workspace.name} projects={names(projects)} />;
}

// Each part streams on its own: the frame renders at once, the page (loading.tsx) shows a skeleton until its data arrives.
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <Suspense fallback={<Sidebar variant="inset" collapsible="icon"><SidebarContent /></Sidebar>}>
          <Side />
        </Suspense>
        <SidebarInset>
          <header className="flex h-12 shrink-0 items-center gap-2 px-4">
            <SidebarTrigger />
            <Suspense fallback={<Skeleton className="h-4 w-40" />}>
              <Crumbs />
            </Suspense>
          </header>
          <Suspense><ToastFromUrl /></Suspense>
          <div className="min-w-0 flex-1 p-6 pt-2">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
