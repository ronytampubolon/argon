import { IconCircle, IconCircleCheck, IconCircleHalf2, IconLayoutDashboard, IconList, IconSearch } from "@tabler/icons-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DraggableCard, DropColumn } from "@/components/board-dnd";
import { TaskFormSheet } from "@/components/task-form-sheet";
import { createTask, setStatus } from "@/lib/actions";
import { api, STATUS_LABEL, STATUSES, type Member, type Project, type Task } from "@/lib/api";
import { dueText } from "@/lib/format";

const STATUS_ICON = { todo: IconCircle, in_progress: IconCircleHalf2, in_review: IconSearch, done: IconCircleCheck };

export default async function Page({ params, searchParams }: PageProps<"/projects/[id]">) {
  const { id } = await params;
  const view = (await searchParams).view === "list" ? "list" : "board";
  const [project, tasks, members] = await Promise.all([
    api<Project>(`/projects/${id}`),
    api<Task[]>(`/projects/${id}/tasks`),
    api<Member[]>("/workspaces/members"),
  ]);
  const name = (uid: number | null) => members.find((m) => m.id === uid)?.name ?? "Unassigned";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-end gap-2">
        <Button asChild variant={view === "board" ? "secondary" : "ghost"} size="sm"><Link href="?view=board"><IconLayoutDashboard />Board</Link></Button>
        <Button asChild variant={view === "list" ? "secondary" : "ghost"} size="sm"><Link href="?view=list"><IconList />List</Link></Button>
        <TaskFormSheet trigger="New task" title="New Task" project={project.name} withStatus submit="Create Task" action={createTask.bind(null, Number(id))} members={members} />
      </div>

      {view === "board" ? (
        <div className="grid gap-4 md:grid-cols-4">
          {STATUSES.map((s, i) => {
            const col = tasks.filter((t) => t.status === s);
            const Icon = STATUS_ICON[s];
            return (
              <DropColumn key={s} status={s}>
                {/* sticky needs an opaque bg: the column's own muted/50 is mixed with the page bg to match it */}
                <div className="sticky top-0 z-10 -mx-2 -mt-2 flex items-center justify-between rounded-t-xl bg-[color-mix(in_oklab,var(--muted)_50%,var(--background))] px-3 py-2">
                  <h2 className="flex items-center gap-2 text-sm font-medium"><Icon className="size-4 text-muted-foreground" />{STATUS_LABEL[s]}<span className="font-normal text-muted-foreground">{col.length}</span></h2>
                  <TaskFormSheet trigger={`New task in ${STATUS_LABEL[s]}`} title="New Task" project={project.name} submit="Create Task" action={createTask.bind(null, Number(id))} members={members} status={s} />
                </div>
                {col.map((t) => {
                  const who = members.find((m) => m.id === t.assigneeId);
                  return (
                    <DraggableCard key={t.id} id={t.id} status={t.status}>
                      <div className="flex items-start justify-between gap-2">
                        {/* draggable={false}: otherwise dragging from the title drags the link, not the card */}
                        <Link href={`/tasks/${t.id}`} draggable={false} className="font-medium hover:underline">{t.title}</Link>
                        <span title={who ? (who.name ?? who.email) : "Unassigned"} className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-medium">{who ? (who.name ?? who.email).slice(0, 2).toUpperCase() : "?"}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                        <Badge variant="outline">{t.priority}</Badge>
                        {t.labels.map((l) => <Badge key={l} variant="secondary">{l}</Badge>)}
                        {t.dueDate && <span>{dueText(t.dueDate)}</span>}
                      </div>
                      {/* buttons stay: drag-and-drop has no touch/keyboard support; on desktop they show on hover/focus */}
                      <div className="flex justify-between md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                        {i > 0 ? <form action={setStatus.bind(null, t.id, STATUSES[i - 1])}><Button size="xs" variant="ghost">← {STATUS_LABEL[STATUSES[i - 1]]}</Button></form> : <span />}
                        {i < 3 && <form action={setStatus.bind(null, t.id, STATUSES[i + 1])}><Button size="xs" variant="ghost">{STATUS_LABEL[STATUSES[i + 1]]} →</Button></form>}
                      </div>
                    </DraggableCard>
                  );
                })}
              </DropColumn>
            );
          })}
        </div>
      ) : (
        <ul className="divide-y rounded-lg border">
          {tasks.map((t) => (
            <li key={t.id}>
              <Link href={`/tasks/${t.id}`} className="flex items-center justify-between gap-4 p-3 hover:bg-accent">
                <span className="truncate">{t.title}</span>
                <span className="flex shrink-0 items-center gap-3 text-sm text-muted-foreground">
                  <Badge variant="secondary">{STATUS_LABEL[t.status]}</Badge>
                  {name(t.assigneeId)} · {dueText(t.dueDate)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

    </div>
  );
}
