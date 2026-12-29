"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";

const LABEL: Record<string, string> = { "my-tasks": "My Tasks", projects: "Projects", documents: "Documents", tasks: "Tasks", backlog: "Backlog", docs: "Docs" };
// sections whose bare URL has no page of its own: tasks go to My Tasks, the others are plain text
const HREF: Record<string, string | null> = { documents: null, backlog: null, tasks: "/my-tasks" };
const title = (s: string) => LABEL[s] ?? s.charAt(0).toUpperCase() + s.slice(1);

// Workspace > Section > #id > page, built from the URL. Project ids show the project's name.
export function AppBreadcrumb({ workspace, projects }: { workspace: string; projects: { id: number; name: string }[] }) {
  const parts = usePathname().split("/").filter(Boolean);
  const crumbs = parts.map((p, i) => {
    const parent = parts[i - 1];
    const isId = /^\d+$/.test(p);
    const path = "/" + parts.slice(0, i + 1).join("/");
    const label = !isId ? title(p) : parent === "projects" ? (projects.find((x) => x.id === Number(p))?.name ?? `#${p}`) : `#${p}`;
    return { label, href: !isId && p in HREF ? HREF[p] : path };
  });
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          {crumbs.length ? <BreadcrumbLink asChild><Link href="/dashboard">{workspace}</Link></BreadcrumbLink> : <BreadcrumbPage>{workspace}</BreadcrumbPage>}
        </BreadcrumbItem>
        {crumbs.map((c, i) => (
          <Fragment key={i}>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {i < crumbs.length - 1 && c.href ? <BreadcrumbLink asChild><Link href={c.href}>{c.label}</Link></BreadcrumbLink> : i < crumbs.length - 1 ? <span>{c.label}</span> : <BreadcrumbPage>{c.label}</BreadcrumbPage>}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
