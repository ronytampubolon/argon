import { IconCircle, IconCircleCheck, IconPlus, IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { addSubtask, deleteSubtask, toggleSubtask } from "@/lib/actions";
import type { Subtask } from "@/lib/api";

export function Subtasks({ parent, id, items }: { parent: "tasks" | "backlog"; id: number; items: Subtask[] }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{items.filter((s) => s.status === "done").length}/{items.length} done</p>
      {items.map((s) => (
        <div key={s.id} className="flex items-center gap-2 text-sm">
          <form action={toggleSubtask.bind(null, s.id, s.status !== "done")}>
            <Button size="icon-sm" variant="ghost" aria-label={s.status === "done" ? "Mark pending" : "Mark done"}>
              {s.status === "done" ? <IconCircleCheck /> : <IconCircle />}
            </Button>
          </form>
          <span className={s.status === "done" ? "flex-1 text-muted-foreground line-through" : "flex-1"}>{s.title}</span>
          <form action={deleteSubtask.bind(null, s.id)}>
            <Button size="icon-sm" variant="ghost" aria-label="Delete subtask"><IconX /></Button>
          </form>
        </div>
      ))}
      <form action={addSubtask.bind(null, parent, id)} className="flex items-center gap-2 rounded-xl border py-2 pr-2 pl-3">
        <IconPlus className="size-5 shrink-0 text-muted-foreground" />
        <input name="title" aria-label="Sub-task title" placeholder="Add a sub-task" required maxLength={255} className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
        <Button type="submit" variant="secondary">Add</Button>
      </form>
    </div>
  );
}
