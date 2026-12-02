"use client";
import { IconBrandTrello, IconChevronDown, IconClipboard, IconHome, IconHomeSpark, IconLayoutBoard, IconLayoutDashboard, IconMoon, IconProgressCheck, IconSettings, IconSettings2, IconSmartHome, IconSquareCheck, IconSubtask, IconSun, IconUserPlus, IconUsers, type Icon as TablerIcon } from "@tabler/icons-react";
import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { ProjectMenu } from "@/components/project-menu";
import { NewProjectDialog } from "@/components/new-project-dialog";
import Image from "next/image";

type Item = { title: string; href: string; icon: TablerIcon };

// Inset sidebar (shadcn "sidebar-08" layout): main nav, projects, secondary nav pinned to the bottom.
export function AppSidebar({
  workspaceName,
  projects,
  isAdmin,
  user,
  ...props
}: {
  workspaceName: string;
  projects: { id: number; name: string }[];
  isAdmin: boolean;
  user: { name: string | null; email: string };
} & React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const [open, setOpen] = useState(true);
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  const main: Item[] = [
    { title: "Home", href: "/", icon: IconSmartHome },
    { title: "My Task", href: "/my-tasks", icon: IconProgressCheck },
    { title: "Members", href: "/members", icon: IconUsers },
  ];
  const secondary: Item[] = [
    ...(isAdmin ? [{ title: "Invite People", href: "/members", icon: IconUserPlus }] : []),
    { title: "Settings", href: "/settings", icon: IconSettings2 },
  ];

  const renderItems = (items: Item[]) =>
    items.map(({ title, href, icon: Icon }) => (
      <SidebarMenuItem key={href}>
        <SidebarMenuButton asChild isActive={active(href)} tooltip={title}>
          <Link href={href}>
            <Icon />
            <span>{title}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    ));

  return (
    <Sidebar variant="inset" collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip={workspaceName}>
              <Link href="/">
                <span className="flex aspect-square rounded-full size-8 items-center justify-center bg-primary font-semibold text-primary-foreground">
                  <Image src={'/icon.png'} width={64} height={64} alt="Argon App"/>
                </span>
                <span className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-semibold">{workspaceName}</span>
                  <span className="truncate text-xs text-muted-foreground">Argon</span>
                </span>
              </Link>
            </SidebarMenuButton>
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
            <NewProjectDialog workspace={workspaceName} />
          </div>
          <SidebarGroupContent>
            {open && (
              <SidebarMenu>
                {projects.map((p) => (
                  <SidebarMenuItem key={p.id}>
                    <SidebarMenuButton asChild isActive={active(`/projects/${p.id}`)} tooltip={p.name}>
                      <Link href={`/projects/${p.id}`}>
                        <IconClipboard />
                        <span>{p.name}</span>
                      </Link>
                    </SidebarMenuButton>
                    <ProjectMenu id={p.id} name={p.name} isAdmin={isAdmin} />
                  </SidebarMenuItem>
                ))}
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
            <UserButton />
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
      <SidebarRail />
    </Sidebar>
  );
}
