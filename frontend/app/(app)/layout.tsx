import { Suspense } from "react";
import { ToastFromUrl } from "@/components/toast-from-url";
import { AppBreadcrumb } from "@/components/app-breadcrumb";
import { AppSidebar } from "@/components/app-sidebar";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { api, type Me, type Project } from "@/lib/api";
import { getWorkspace } from "@/lib/session";

async function Shell({ children }: { children: React.ReactNode }) {
  const [workspace, projects, me] = await Promise.all([getWorkspace(), api<Project[]>("/projects"), api<Me>("/me")]);
  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar
          workspaceName={workspace.name}
          isAdmin={workspace.role === "admin"}
          user={{ name: me.name, email: me.email }}
          projects={projects.map(({ id, name }) => ({ id, name }))}
        />
        <SidebarInset>
          <header className="flex h-12 shrink-0 items-center gap-2 px-4">
            <SidebarTrigger />
            <AppBreadcrumb workspace={workspace.name} projects={projects.map(({ id, name }) => ({ id, name }))} />
          </header>
          <Suspense><ToastFromUrl /></Suspense>
          <div className="min-w-0 flex-1 p-6 pt-2">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-6 text-muted-foreground">Loading…</div>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
