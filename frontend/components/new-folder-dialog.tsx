"use client";
import { IconChevronRight, IconFolder } from "@tabler/icons-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { createFolder } from "@/lib/actions";

// Controlled by the sidebar. `parent` set = a sub-folder (folders go two levels deep at most).
export function NewFolderDialog({ open, onOpenChange, workspace, parent }: { open: boolean; onOpenChange: (o: boolean) => void; workspace: string; parent: { id: number; name: string } | null }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="gap-0 p-0 sm:max-w-md">
        <form
          action={async (f) => {
            await createFolder(parent?.id ?? null, f);
            toast.success("Folder created");
            onOpenChange(false);
          }}
          className="flex flex-col"
        >
          <div className="flex flex-col gap-4 p-6">
            <DialogTitle className="flex items-center gap-2 text-sm font-normal">
              <span className="uppercase text-muted-foreground">{parent?.name ?? workspace}</span>
              <IconChevronRight className="size-4 text-muted-foreground" />
              {parent ? "New sub-folder" : "New folder"}
            </DialogTitle>
            <DialogDescription className="sr-only">Name the folder.</DialogDescription>
            <span className="flex size-10 items-center justify-center rounded-xl border shadow-xs"><IconFolder className="size-5" /></span>
            <input name="name" placeholder="Folder name" aria-label="Folder name" required maxLength={255} autoFocus className="mt-2 bg-transparent font-heading text-3xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground/60" />
          </div>
          <div className="flex justify-end gap-2 rounded-b-4xl border-t bg-muted/50 px-6 py-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">Create folder</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
