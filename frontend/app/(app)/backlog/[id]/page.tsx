import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/confirm-dialog";
import { Subtasks } from "@/components/subtasks";
import { TaskForm } from "@/components/task-form";
import { deleteBacklogItem, moveBacklogToTask, updateBacklogItem } from "@/lib/actions";
import { api, type BacklogItem, type Member, type Subtask } from "@/lib/api";

export default async function Page({ params }: PageProps<"/backlog/[id]">) {
  const { id } = await params;
  const [item, subtasks, members] = await Promise.all([
    api<BacklogItem>(`/backlog/${id}`),
    api<Subtask[]>(`/backlog/${id}/subtasks`),
    api<Member[]>("/workspaces/members"),
  ]);
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
      <h1 className="text-xl font-semibold">Backlog item ({item.state})</h1>
      <TaskForm action={updateBacklogItem.bind(null, item.id, item.projectId)} members={members} task={item} submit="Save" />
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">Sub-tasks</h2>
        <Subtasks parent="backlog" id={item.id} items={subtasks} />
      </section>
      <div className="flex gap-2">
        {item.state === "planned" && <form action={moveBacklogToTask.bind(null, item.id)}><Button size="sm">Move to task</Button></form>}
        <ConfirmButton label="Delete" title="Delete this backlog item?" description="The item and its subtasks will be permanently deleted." action={deleteBacklogItem.bind(null, item.id, item.projectId)} />
      </div>
    </div>
  );
}
