"use client";
import { IconDots, IconFolderPlus, IconPlus, IconTrash } from "@tabler/icons-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SidebarMenuAction } from "@/components/ui/sidebar";

// "…" menu of a sidebar folder. Anyone can add a project; structure changes are admin-only (the API enforces it too).
export function FolderMenu({ name, isAdmin, canNest, onNewProject, onNewFolder, onDelete }: { name: string; isAdmin: boolean; canNest: boolean; onNewProject: () => void; onNewFolder: () => void; onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarMenuAction showOnHover aria-label={`${name} options`}><IconDots /></SidebarMenuAction>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="start">
        <DropdownMenuItem onSelect={onNewProject}><IconPlus />New project here</DropdownMenuItem>
        {isAdmin && canNest && <DropdownMenuItem onSelect={onNewFolder}><IconFolderPlus />New sub-folder</DropdownMenuItem>}
        {isAdmin && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onDelete}><IconTrash />Delete folder</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
