"use client";
import { IconChevronRight, IconPlus } from "@tabler/icons-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { TaskForm } from "@/components/task-form";
import type { Member, Status } from "@/lib/constants";

// "New task" / "New backlog item": a side sheet that closes itself once the server action succeeds.
export function TaskFormSheet({
  trigger,
  title,
  submit,
  action,
  members,
  status,
  withStatus = !!status,
  project,
  success = "Task created",
}: {
  trigger: string;
  title: string;
  submit: string;
  action: (f: FormData) => Promise<void>;
  members: Member[];
  status?: Status; // preset column; the trigger becomes a small + icon
  withStatus?: boolean; // tasks have a status chip, backlog items don't
  project?: string; // breadcrumb prefix
  success?: string; // toast text
}) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {status ? <Button size="icon-sm" variant="ghost" aria-label={trigger}><IconPlus /></Button> : <Button size="sm"><IconPlus />{trigger}</Button>}
      </SheetTrigger>
      <SheetContent className="p-0 lg:max-w-2xl" showCloseButton={false}>
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 text-base font-semibold">
            {project && <><span className="font-semibold text-muted-foreground">{project}</span><IconChevronRight className="text-muted-foreground" /></>}
            {title}
          </SheetTitle>
          <SheetDescription className="sr-only">Fill in the details, you can edit them later.</SheetDescription>
        </SheetHeader>
        <TaskForm action={action} members={members} status={withStatus ? (status ?? "todo") : undefined} submit={submit} onDone={() => setOpen(false)} success={success} />
      </SheetContent>
    </Sheet>
  );
}
