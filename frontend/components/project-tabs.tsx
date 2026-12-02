"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

// Segmented pill nav; Tasks (empty path) matches exactly, the others by prefix.
export function ProjectTabs({ id, tabs }: { id: string; tabs: { path: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 rounded-lg border p-0.5 text-sm">
      {tabs.map(({ path, label }) => {
        const href = `/projects/${id}${path}`;
        const active = path ? pathname.startsWith(href) : pathname === href;
        return (
          <Link key={label} href={href} aria-current={active ? "page" : undefined} className={cn("rounded-md px-3 py-1", active ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
