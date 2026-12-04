"use client";
import { IconChecks, IconTrash } from "@tabler/icons-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { clearNotifications, markAllRead } from "@/lib/actions";

export function InboxActions({ hasUnread, hasAny }: { hasUnread: boolean; hasAny: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center gap-1">
      <form action={markAllRead}>
        <Button type="submit" variant="ghost" size="sm" disabled={!hasUnread}><IconChecks />Mark all read</Button>
      </form>
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Clear inbox" disabled={!hasAny} onClick={() => setOpen(true)}><IconTrash /></Button>
      <ConfirmDialog open={open} onOpenChange={setOpen} title="Clear your inbox?" description="Every notification is deleted for good. This cannot be undone." confirm="Clear all" action={clearNotifications} />
    </div>
  );
}
