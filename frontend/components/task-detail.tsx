"use client";
import { createContext, useContext, useState, useTransition } from "react";
import Link from "next/link";
import { IconArrowsSort, IconCircleDot, IconFolder, IconCalendar, IconTag, IconUser } from "@tabler/icons-react";
import { toast } from "sonner";
import { DatePicker } from "@/components/date-picker";
import { NONE, PillSelect } from "@/components/task-form";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { TaskValues } from "@/lib/actions";
import { PRIORITIES, STATUS_LABEL, STATUSES, type Member, type Task } from "@/lib/constants";

// The whole detail page edits one controlled `values` object; Save sends it in one call.
// A context (not a <form>) lets the title, the tabs and the properties panel sit in different
// columns while Sub-tasks/Comments keep their own forms.
const Ctx = createContext<{ v: TaskValues; set: <K extends keyof TaskValues>(k: K, val: TaskValues[K]) => void; saving: boolean; save: () => void } | null>(null);
const useTask = () => useContext(Ctx)!;

export function TaskEditor({ task, save, children }: { task: Task; save: (v: TaskValues) => Promise<void>; children: React.ReactNode }) {
  const [v, setV] = useState<TaskValues>({
    title: task.title,
    description: task.description ?? "",
    status: task.status,
    priority: task.priority,
    assigneeId: task.assigneeId ? String(task.assigneeId) : NONE,
    labels: task.labels.join(", "),
    startDate: task.startDate ?? "",
    dueDate: task.dueDate ?? "",
  });
  const [saving, start] = useTransition();
  const set = <K extends keyof TaskValues>(k: K, val: TaskValues[K]) => setV((p) => ({ ...p, [k]: val }));
  const onSave = () =>
    start(async () => {
      try {
        await save(v);
        toast.success("Task saved");
      } catch {
        toast.error("Could not save the task");
      }
    });
  return <Ctx.Provider value={{ v, set, saving, save: onSave }}>{children}</Ctx.Provider>;
}

export function TaskTitle({ project, projectId, taskId }: { project: string; projectId: number; taskId: number }) {
  const { v, set } = useTask();
  return (
    <div className="flex flex-col gap-4">
      <input aria-label="Title" value={v.title} onChange={(e) => set("title", e.target.value)} required maxLength={255} className="bg-transparent font-heading text-3xl font-bold tracking-tight outline-none" />
      <Textarea aria-label="Description" placeholder="Add a description for your task…" value={v.description} onChange={(e) => set("description", e.target.value)} className="min-h-40 rounded-none border-none focus:rounded-lg bg-transparent" />
    </div>
  );
}

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-1 py-2">
      <span className="flex items-center gap-3 text-sm text-muted-foreground [&>svg]:size-5">{icon}{label}</span>
      <div className="flex min-w-0 justify-end [&_button]:w-auto [&_button]:justify-end">{children}</div>
    </div>
  );
}

export function TaskProperties({ task, members, project, remove }: { task: Task; members: Member[]; project: string; remove: React.ReactNode }) {
  const { v, set, saving, save } = useTask();
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Properties</h2>
      <div className="flex flex-col divide-y rounded-2xl border px-3 py-1">
        <Row icon={<IconCircleDot />} label="Status">
          <PillSelect plain name="status" label="Status" icon={null} value={v.status} onValueChange={(x) => set("status", x as TaskValues["status"])} options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
        </Row>
        <Row icon={<IconArrowsSort />} label="Priority">
          <PillSelect plain name="priority" label="Priority" icon={null} value={v.priority} onValueChange={(x) => set("priority", x)} options={PRIORITIES.map((p) => ({ value: p, label: p }))} />
        </Row>
        <Row icon={<IconUser />} label="Assignee">
          <PillSelect plain name="assigneeId" label="Assignee" icon={null} value={v.assigneeId} onValueChange={(x) => set("assigneeId", x)} options={[{ value: NONE, label: "Unassigned" }, ...members.map((m) => ({ value: String(m.id), label: m.name ?? m.email }))]} />
        </Row>
        <Row icon={<IconTag />} label="Labels">
          <input aria-label="Labels" placeholder="Add labels" value={v.labels} onChange={(e) => set("labels", e.target.value)} className="w-40 bg-transparent px-2 text-right text-sm outline-none placeholder:text-muted-foreground" />
        </Row>
        <Row icon={<IconCalendar />} label="Start date"><DatePicker plain name="startDate" label="Set date" defaultValue={v.startDate} onChange={(x) => set("startDate", x)} /></Row>
        <Row icon={<IconCalendar />} label="Due date"><DatePicker plain name="dueDate" label="Set date" defaultValue={v.dueDate} onChange={(x) => set("dueDate", x)} /></Row>
        <Row icon={<IconFolder />} label="Project">
          <Link href={`/projects/${task.projectId}`} className="px-2 text-sm hover:underline">{project}</Link>
        </Row>
      </div>
      <div className="flex items-center justify-between">
        {remove}
        <Button type="button" onClick={save} disabled={saving || !v.title.trim()}>{saving ? "Saving…" : "Save"}</Button>
      </div>
    </section>
  );
}
