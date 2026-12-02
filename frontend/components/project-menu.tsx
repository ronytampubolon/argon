"use client";
import { IconDots, IconFolderOpen, IconSettings, IconShare3, IconTrash } from "@tabler/icons-react";
import { useState } from "react";
import Link from "next/link";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SidebarMenuAction } from "@/components/ui/sidebar";
import { deleteProject } from "@/lib/actions";

// "…" menu of a sidebar project. Settings, sharing and deleting are admin-only (the backend enforces it too).
export function ProjectMenu({ id, name, isAdmin }: { id: number; name: string; isAdmin: boolean }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuAction showOnHover aria-label={`${name} options`}><IconDots /></SidebarMenuAction>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start">
          <DropdownMenuItem asChild><Link href={`/projects/${id}`}><IconFolderOpen />View Project</Link></DropdownMenuItem>
          {isAdmin && (
            <>
              <DropdownMenuItem asChild><Link href={`/projects/${id}/settings#invite`}><IconShare3 />Share Project</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link href={`/projects/${id}/settings`}><IconSettings />Project settings</Link></DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setConfirm(true)}><IconTrash />Delete Project</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete “${name}”?`}
        description="This permanently deletes the project with all its tasks, backlog, documents and activity. This can’t be undone."
        confirm="Delete project"
        action={() => deleteProject(id)}
      />
    </>
  );
}
