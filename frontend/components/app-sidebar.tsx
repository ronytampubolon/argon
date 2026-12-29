"use client";
import { IconCheck, IconChevronDown, IconChevronRight, IconFolder, IconFolderOpen, IconFolderPlus, IconPlus, IconSelector, IconClipboard, IconHome, IconInbox, IconHomeSpark, IconLayoutBoard, IconLayoutDashboard, IconMoon, IconProgressCheck, IconSettings, IconSettings2, IconSmartHome, IconSquareCheck, IconSubtask, IconSun, IconUserPlus, IconUsers, type Icon as TablerIcon } from "@tabler/icons-react";
import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { deleteFolder, switchWorkspace } from "@/lib/actions";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { ProjectMenu } from "@/components/project-menu";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FolderMenu } from "@/components/folder-menu";
import { NewFolderDialog } from "@/components/new-folder-dialog";
import { NewProjectDialog } from "@/components/new-project-dialog";
import { Button } from "@/components/ui/button";
import Image from "next/image";

type Folder = { id: number; parentId: number | null; name: string };
type Item = { title: string; href: string; icon: TablerIcon; badge?: number };

// Inset sidebar (shadcn "sidebar-08" layout): main nav, projects, secondary nav pinned to the bottom.
export function AppSidebar({
  workspaceName,
  workspaceId,
  workspaceIcon,
  workspaces,
  folders,
  projects,
  isAdmin,
  user,
  unread,
  ...props
}: {
  workspaceName: string;
  workspaceId: number;
  workspaceIcon: string | null;
  workspaces: { id: number; name: string }[];
  folders: Folder[];
  projects: { id: number; name: string; folderId: number | null }[];
  isAdmin: boolean;
  user: { name: string | null; email: string };
  unread: number;
} & React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const [open, setOpen] = useState(true);
  const [closed, setClosed] = useState<Set<number>>(new Set()); // folders the user collapsed
  // The create dialogs close themselves when the page changes (creating a project redirects to it).
  const [projectDlg, setProjectDlg] = useState<{ folderId: number | null; at: string } | null>(null);
  const [folderDlg, setFolderDlg] = useState<{ parent: Folder | null; at: string } | null>(null);
  const [deleting, setDeleting] = useState<Folder | null>(null);
  const [brokenIcon, setBrokenIcon] = useState<string | null>(null); // a link that fails to load falls back to the default icon
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const main: Item[] = [
    { title: "Home", href: "/dashboard", icon: IconSmartHome },
    { title: "Inbox", href: "/inbox", icon: IconInbox, badge: unread },
    { title: "My Task", href: "/my-tasks", icon: IconProgressCheck },
    { title: "Members", href: "/members", icon: IconUsers },
  ];
  const secondary: Item[] = [
    ...(isAdmin ? [{ title: "Invite People", href: "/members", icon: IconUserPlus }] : []),
    { title: "Settings", href: "/settings", icon: IconSettings2 },
  ];

  const renderItems = (items: Item[]) =>
    items.map(({ title, href, icon: Icon, badge }) => (
      <SidebarMenuItem key={href}>
        <SidebarMenuButton asChild isActive={active(href)} tooltip={title}>
          <Link href={href}>
            <Icon />
            <span>{title}</span>
          </Link>
        </SidebarMenuButton>
        {!!badge && <SidebarMenuBadge>{badge > 99 ? "99+" : badge}</SidebarMenuBadge>}
      </SidebarMenuItem>
    ));

  const renderProject = (p: { id: number; name: string }, nested: boolean) => {
    const Item = nested ? SidebarMenuSubItem : SidebarMenuItem;
    const link = (
      <Link href={`/projects/${p.id}`}>
        <IconClipboard />
        <span>{p.name}</span>
      </Link>
    );
    return (
      <Item key={`p${p.id}`}>
        {nested ? <SidebarMenuSubButton asChild isActive={active(`/projects/${p.id}`)}>{link}</SidebarMenuSubButton> : <SidebarMenuButton asChild isActive={active(`/projects/${p.id}`)} tooltip={p.name}>{link}</SidebarMenuButton>}
        <ProjectMenu id={p.id} name={p.name} isAdmin={isAdmin} />
      </Item>
    );
  };

  // depth 1 = top-level folder (may hold sub-folders), depth 2 = sub-folder (holds projects only)
  const renderFolder = (f: Folder, depth: 1 | 2): React.ReactNode => {
    const Item = depth === 1 ? SidebarMenuItem : SidebarMenuSubItem;
    const isOpen = !closed.has(f.id);
    const toggle = () => setClosed((c) => { const n = new Set(c); if (n.has(f.id)) n.delete(f.id); else n.add(f.id); return n; });
    const label = (
      <>
        {isOpen ? <IconFolderOpen /> : <IconFolder />}
        <span>{f.name}</span>
        <IconChevronRight className={`ml-auto transition-transform ${isOpen ? "rotate-90" : ""}`} />
      </>
    );
    const subs = depth === 1 ? folders.filter((c) => c.parentId === f.id) : [];
    const inside = projects.filter((p) => p.folderId === f.id);
    return (
      <Item key={`f${f.id}`}>
        {depth === 1 ? (
          <SidebarMenuButton onClick={toggle} aria-expanded={isOpen} tooltip={f.name}>{label}</SidebarMenuButton>
        ) : (
          <SidebarMenuSubButton asChild><button type="button" onClick={toggle} aria-expanded={isOpen}>{label}</button></SidebarMenuSubButton>
        )}
        <FolderMenu
          name={f.name}
          isAdmin={isAdmin}
          canNest={depth === 1}
          onNewProject={() => setProjectDlg({ folderId: f.id, at: pathname })}
          onNewFolder={() => setFolderDlg({ parent: f, at: pathname })}
          onDelete={() => setDeleting(f)}
        />
        {isOpen && (subs.length > 0 || inside.length > 0) && (
          <SidebarMenuSub>
            {subs.map((c) => renderFolder(c, 2))}
            {inside.map((p) => renderProject(p, true))}
          </SidebarMenuSub>
        )}
      </Item>
    );
  };

  // What deleting a folder takes with it, for the confirmation text.
  const doomed = deleting ? [deleting.id, ...folders.filter((c) => c.parentId === deleting.id).map((c) => c.id)] : [];
  const doomedFolders = doomed.length - 1;
  const doomedProjects = projects.filter((p) => p.folderId !== null && doomed.includes(p.folderId)).length;

  return (
    <Sidebar variant="inset" collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" tooltip={workspaceName}>
                  <span className="flex aspect-square rounded-full size-8 items-center justify-center bg-primary font-semibold text-primary-foreground">
                    {workspaceIcon && brokenIcon !== workspaceIcon ? (
                      // eslint-disable-next-line @next/next/no-img-element -- user-supplied link, no next/image domain config
                      <img src={workspaceIcon} alt="" referrerPolicy="no-referrer" onError={() => setBrokenIcon(workspaceIcon)} className="size-full rounded-full object-cover" />
                    ) : (
                      <Image src={'/icon.png'} width={64} height={64} alt="Argon App"/>
                    )}
                  </span>
                  <span className="grid flex-1 text-left leading-tight">
                    <span className="truncate font-semibold">{workspaceName}</span>
                    <span className="truncate text-xs text-muted-foreground">Argon</span>
                  </span>
                  <IconSelector className="ml-auto text-muted-foreground" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-56">
                <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
                {workspaces.map((w) => (
                  <DropdownMenuItem key={w.id} onSelect={() => switchWorkspace(w.id)}>
                    <span className="truncate">{w.name}</span>
                    {w.id === workspaceId && <IconCheck className="ml-auto" />}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild><Link href="/onboarding"><IconPlus />Create workspace</Link></DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(main)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <div className="flex items-center justify-between group-data-[collapsible=icon]:hidden">
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-1 px-2 py-1 text-sm font-medium">
              Projects <IconChevronDown size="16" className={open ? "" : "-rotate-90"} />
            </button>
            <span className="flex items-center">
              {isAdmin && <Button size="icon-sm" variant="ghost" aria-label="New folder" onClick={() => setFolderDlg({ parent: null, at: pathname })}><IconFolderPlus /></Button>}
              <Button size="icon-sm" variant="ghost" aria-label="New project" onClick={() => setProjectDlg({ folderId: null, at: pathname })}><IconPlus /></Button>
            </span>
          </div>
          <SidebarGroupContent>
            {open && (
              <SidebarMenu>
                {folders.filter((f) => f.parentId === null).map((f) => renderFolder(f, 1))}
                {projects.filter((p) => p.folderId === null).map((p) => renderProject(p, false))}
              </SidebarMenu>
            )}
          </SidebarGroupContent>
        </SidebarGroup>

        {/* secondary navigation: mt-auto pushes it to the bottom of the content area */}
        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(secondary)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem className="flex items-center gap-2 p-2">
            {/* Clerk's markup differs between server and browser; render it after hydration, holding its space */}
            {mounted ? <UserButton /> : <span className="size-7 shrink-0 rounded-full bg-muted" />}
            <span className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
              <span className="truncate text-sm font-medium">{user.name ?? user.email}</span>
              {user.name && <span className="truncate text-xs text-muted-foreground">{user.email}</span>}
            </span>
            <span className="flex rounded-full border p-0.5 group-data-[collapsible=icon]:hidden">
              {([["dark", IconMoon], ["light", IconSun]] as const).map(([t, Icon]) => (
                <button key={t} type="button" aria-label={`${t} theme`} onClick={() => setTheme(t)} className={`rounded-full p-1 ${mounted && resolvedTheme === t ? "bg-muted" : "text-muted-foreground"}`}><Icon size={16} /></button>
              ))}
            </span>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <NewProjectDialog open={projectDlg?.at === pathname} onOpenChange={(o) => !o && setProjectDlg(null)} workspace={workspaceName} folders={folders} defaultFolderId={projectDlg?.folderId ?? null} />
      <NewFolderDialog open={folderDlg?.at === pathname} onOpenChange={(o) => !o && setFolderDlg(null)} workspace={workspaceName} parent={folderDlg?.parent ?? null} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete “${deleting?.name}”?`}
        description={`This permanently deletes the folder${doomedFolders ? `, its ${doomedFolders} sub-folder${doomedFolders === 1 ? "" : "s"}` : ""} and ${doomedProjects} project${doomedProjects === 1 ? "" : "s"} inside, with all their tasks, backlog, documents and activity. This can’t be undone.`}
        confirm="Delete folder and projects"
        action={() => deleteFolder(deleting!.id)}
      />
      <SidebarRail />
    </Sidebar>
  );
}
