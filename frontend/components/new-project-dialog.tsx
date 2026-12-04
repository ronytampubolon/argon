"use client";
import { IconChevronRight, IconLayoutDashboard } from "@tabler/icons-react";
import { useState } from "react";
import { NONE } from "@/components/task-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createProject } from "@/lib/actions";
import { folderOptions } from "@/lib/constants";

type Folder = { id: number; parentId: number | null; name: string };

// Controlled by the sidebar (the + button and each folder's menu open it). The form lives in its own
// component so its fields start empty every time the dialog opens.
export function NewProjectDialog({ open, onOpenChange, workspace, folders, defaultFolderId }: { open: boolean; onOpenChange: (o: boolean) => void; workspace: string; folders: Folder[]; defaultFolderId: number | null }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="gap-0 p-0 sm:max-w-xl">
        <ProjectForm workspace={workspace} folders={folders} defaultFolderId={defaultFolderId} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ProjectForm({ workspace, folders, defaultFolderId, onCancel }: { workspace: string; folders: Folder[]; defaultFolderId: number | null; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [typedKey, setTypedKey] = useState<string | null>(null); // null = still following the name
  const key = typedKey ?? name.replace(/[^a-z0-9]/gi, "").slice(0, 3).toUpperCase();
  return (
    <form action={createProject} className="flex flex-col">
      <div className="flex flex-col gap-4 p-6">
        <DialogTitle className="flex items-center gap-2 text-sm font-normal">
          <span className="uppercase text-muted-foreground">{workspace}</span>
          <IconChevronRight className="size-4 text-muted-foreground" />
          Create a new project
        </DialogTitle>
        <DialogDescription className="sr-only">Give the project a name.</DialogDescription>
        <span className="flex size-10 items-center justify-center rounded-xl border shadow-xs"><IconLayoutDashboard className="size-5" /></span>
        <input name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Project name" aria-label="Project name" required maxLength={255} autoFocus className="mt-4 bg-transparent font-heading text-4xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground/60" />
        <label className="mt-2 flex items-center gap-3 rounded-2xl border bg-muted/30 p-3 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Key:</span>
          <input name="key" value={key} onChange={(e) => setTypedKey(e.target.value.toUpperCase())} placeholder="PRO" aria-label="Project key" pattern="[A-Za-z][A-Za-z0-9]{1,9}" maxLength={10} className="h-9 w-24 rounded-xl border bg-background px-3 text-foreground uppercase outline-none focus-visible:ring-3 focus-visible:ring-ring/30" />
          Used for ticket IDs (e.g., ABC-123)
        </label>
        {folders.length > 0 && (
          <div className="flex items-center gap-3 rounded-2xl border bg-muted/30 p-3 text-sm">
            <span className="font-medium">Folder:</span>
            <Select name="folderId" defaultValue={String(defaultFolderId ?? NONE)}>
              <SelectTrigger aria-label="Folder" className="w-full bg-background"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>No folder</SelectItem>
                {folderOptions(folders).map((o) => <SelectItem key={o.id} value={String(o.id)}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2 rounded-b-4xl border-t bg-muted/50 px-6 py-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={!name.trim()}>Create Project</Button>
      </div>
    </form>
  );
}
