"use client";
import { IconCircle, IconLabelImportant, IconMinus, IconTag, IconUser } from "@tabler/icons-react";
import { useState } from "react";
import { toast } from "sonner";
import { DatePicker } from "@/components/date-picker";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { PRIORITIES, STATUS_LABEL, STATUSES, type Member, type Status, type Task } from "@/lib/constants";

// Radix items can't have an empty value, so "no assignee" travels as NONE (the server action maps it to null).
export const NONE = "none";

export function PillSelect({ name, label, icon, defaultValue, value, onValueChange, options, className, form, plain }: { name: string; label: string; icon: React.ReactNode; defaultValue?: string; value?: string; onValueChange?: (v: string) => void; options: { value: string; label: string }[]; className?: string; form?: string; plain?: boolean }) {
  return (
    <Select name={name} defaultValue={defaultValue} value={value} onValueChange={onValueChange} form={form}>
      <SelectTrigger aria-label={label} className={`h-9 w-full rounded-lg bg-transparent capitalize ${plain ? "border-0 px-2 shadow-none hover:bg-muted" : ""} ${className ?? ""}`}>
        {icon}
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => <SelectItem key={o.value} value={o.value} className="capitalize">{o.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

const pill = "flex h-9 items-center gap-2 rounded-lg border bg-transparent px-3 text-sm text-muted-foreground focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30";
const control = "min-w-0 flex-1 bg-transparent text-foreground outline-none";

// Shared by "new task", "edit task" and the backlog forms. With onDone (inside a sheet) it also
// shows Cancel and "Create more"; client component so the sheet can close on success.
export function TaskForm({
  action,
  members,
  task,
  status,
  submit,
  onDone,
  success,
}: {
  action: (f: FormData) => Promise<void>;
  members: Member[];
  task?: Omit<Task, "status"> & { status?: Status }; // backlog items have no status
  status?: Status; // shows the status chip, preselected (edit forms pass task.status instead)
  submit: string;
  onDone?: () => void;
  success?: string; // toast text after a create (edit forms redirect, so the redirect carries the toast)
}) {
  const [more, setMore] = useState(false);
  const currentStatus = task?.status ?? status;
  // Inside a sheet (onDone) the form fills it; on a page it is a card with its actions in the footer.
  const inSheet = !!onDone;
  const Frame = inSheet ? "div" : Card;
  const Body = inSheet ? "div" : CardContent;
  const Foot = inSheet ? "div" : CardFooter;
  return (
    <form
      action={async (f) => {
        await action(f);
        if (success) toast.success(success);
        if (!more) onDone?.();
      }}
      className="flex flex-1 flex-col"
    >
      <Frame className="flex flex-1 flex-col">
      <Body className={inSheet ? "flex flex-1 flex-col gap-4 px-4 pb-4" : "flex flex-col gap-4"}>
        <input name="title" placeholder="Task title" aria-label="Title" required maxLength={255} autoFocus={!task} defaultValue={task?.title} className="bg-transparent text-3xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground/60" />
        <textarea name="description" placeholder="Add a description for your task…" aria-label="Description" defaultValue={task?.description ?? ""} className="min-h-40 flex-1 resize-none bg-transparent text-base outline-none placeholder:text-muted-foreground/60" />
        <div className="grid grid-cols-2 gap-2">
          {currentStatus && <PillSelect name="status" label="Status" icon={<IconCircle size="14" />} defaultValue={currentStatus} options={STATUSES.map((v) => ({ value: v, label: STATUS_LABEL[v] }))} />}
          <PillSelect
            name="assigneeId"
            label="Assignee"
            icon={<IconUser size="14" />}
            className={currentStatus ? "" : "col-span-2"}
            defaultValue={task?.assigneeId ? String(task.assigneeId) : NONE}
            options={[{ value: NONE, label: "Unassigned" }, ...members.map((m) => ({ value: String(m.id), label: m.name ?? m.email }))]}
          />
          <DatePicker name="startDate" label="Start date" defaultValue={task?.startDate} />
          <DatePicker name="dueDate" label="Due date" defaultValue={task?.dueDate} />
          <PillSelect name="priority" label="Priority" icon={<IconLabelImportant size="14" />} defaultValue={task?.priority ?? "medium"} options={PRIORITIES.map((v) => ({ value: v, label: v }))} />
          <label className={pill}><IconTag size="14" /><input name="labels" placeholder="Labels (a, b)" aria-label="Labels" defaultValue={task?.labels.join(", ")} className={control} /></label>
        </div>
      </Body>
      <Foot className={inSheet ? "flex items-center justify-between border-t px-4 py-4" : "justify-end"}>
        {onDone ? (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={more} onChange={(e) => setMore(e.target.checked)} className="size-4 accent-primary" />Create more
          </label>
        ) : <span />}
        <div className="flex gap-2">
          {onDone && <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>}
          <Button type="submit">{submit}</Button>
        </div>
      </Foot>
      </Frame>
    </form>
  );
}
