import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TaskFormSheet } from "@/components/task-form-sheet";
import { createBacklogItem, moveBacklogToTask, setBacklogState } from "@/lib/actions";
import { api, type BacklogItem, type Member, type Project } from "@/lib/api";

export default async function Page({ params }: PageProps<"/projects/[id]/backlog">) {
  const { id } = await params;
  const [project, items, members] = await Promise.all([api<Project>(`/projects/${id}`), api<BacklogItem[]>(`/projects/${id}/backlog`), api<Member[]>("/workspaces/members")]);
  const groups = [
    ["planned", "Planned"],
    ["archived", "Archived"],
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <TaskFormSheet trigger="New backlog item" title="New Backlog Item" project={project.name} submit="Add to Backlog" success="Added to backlog" action={createBacklogItem.bind(null, Number(id))} members={members} />
      </div>
      {groups.map(([state, title]) => (
        <section key={state} className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">{title}</h2>
          <ul className="divide-y rounded-lg border">
            {items.filter((i) => i.state === state).map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <Link href={`/backlog/${i.id}`} className="flex flex-1 items-center gap-2 truncate hover:underline">
                  {i.title}
                  <Badge variant="outline">{i.priority}</Badge>
                </Link>
                <div className="flex gap-1">
                  {state === "planned" && (
                    <form action={moveBacklogToTask.bind(null, i.id)}><Button size="xs">Move to task</Button></form>
                  )}
                  <form action={setBacklogState.bind(null, i.id, state === "planned" ? "archived" : "planned")}>
                    <Button size="xs" variant="outline">{state === "planned" ? "Archive" : "Restore"}</Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
