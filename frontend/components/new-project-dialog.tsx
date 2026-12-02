"use client";
import { IconChevronRight, IconLayoutDashboard, IconPlus } from "@tabler/icons-react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { createProject } from "@/lib/actions";

export function NewProjectDialog({ workspace }: { workspace: string }) {
  const pathname = usePathname();
  // open only while still on the page it was opened from: createProject redirects, which closes it
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [typedKey, setTypedKey] = useState<string | null>(null); // null = still following the name
  const key = typedKey ?? name.replace(/[^a-z0-9]/gi, "").slice(0, 3).toUpperCase();
  return (
    <Dialog open={openedAt === pathname} onOpenChange={(o) => { setOpenedAt(o ? pathname : null); setName(""); setTypedKey(null); }}>
      <DialogTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label="New project"><IconPlus /></Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="gap-0 p-0 sm:max-w-xl">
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
          </div>
          <div className="flex justify-end gap-2 rounded-b-4xl border-t bg-muted/50 px-6 py-4">
            <Button type="button" variant="outline" onClick={() => setOpenedAt(null)}>Cancel</Button>
            <Button type="submit" disabled={!name.trim()}>Create Project</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
