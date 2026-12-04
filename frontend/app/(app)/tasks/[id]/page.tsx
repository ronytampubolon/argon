import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Comments } from "@/components/comments";
import { ConfirmButton } from "@/components/confirm-dialog";
import { Subtasks } from "@/components/subtasks";
import { TaskEditor, TaskProperties, TaskTitle } from "@/components/task-detail";
import { deleteTask, saveTask } from "@/lib/actions";
import { api, STATUS_LABEL, type Activity, type Comment, type Member, type Project, type Subtask, type Task } from "@/lib/api";
import { ago } from "@/lib/format";

export default async function Page({ params }: PageProps<"/tasks/[id]">) {
  const { id } = await params;
  const task = await api<Task>(`/tasks/${id}`);
  const [project, members, subtasks, comments, activities] = await Promise.all([
    api<Project>(`/projects/${task.projectId}`),
    api<Member[]>("/workspaces/members"),
    api<Subtask[]>(`/tasks/${id}/subtasks`),
    api<Comment[]>(`/tasks/${id}/comments`),
    api<Activity[]>(`/projects/${task.projectId}/activities`),
  ]);
  const history = activities.filter((a) => a.taskId === task.id && a.type === "status_changed");

  return (
    <TaskEditor task={task} save={saveTask.bind(null, task.id)}>
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex flex-col gap-8">
        <TaskTitle project={project.name} projectId={task.projectId} taskId={task.id} />
        <Tabs defaultValue="subtasks">
          <TabsList variant="line" className="w-full justify-start border-b">
            <TabsTrigger value="subtasks">Sub-tasks</TabsTrigger>
            <TabsTrigger value="comments">Comments <Badge variant="secondary">{comments.length}</Badge></TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>
          <TabsContent value="subtasks" className="pt-4"><Subtasks parent="tasks" id={task.id} items={subtasks} /></TabsContent>
          <TabsContent value="comments" className="pt-4"><Comments taskId={task.id} items={comments} members={members} /></TabsContent>
          <TabsContent value="activity" className="flex flex-col gap-2 pt-4 text-sm">
            {history.length === 0 && <p className="text-muted-foreground">No activity yet.</p>}
            {history.map((a) => (
              <p key={a.id} className="text-muted-foreground">
                <span className="font-medium text-foreground">{a.actorName ?? a.actorEmail}</span> changed status from {STATUS_LABEL[a.meta?.from as keyof typeof STATUS_LABEL] ?? "?"} to {a.meta?.to ? STATUS_LABEL[a.meta.to] : "?"} · {ago(a.createdAt)}
              </p>
            ))}
          </TabsContent>
        </Tabs>
      </div>
      <aside className="lg:border-l lg:pl-8">
        <TaskProperties
          task={task}
          members={members}
          project={project.name}
          remove={<ConfirmButton variant="ghost" label="Delete" title="Delete this task?" description="The task, its subtasks and comments will be permanently deleted." action={deleteTask.bind(null, task.id, task.projectId)} />}
        />
      </aside>
    </div>
    </TaskEditor>
  );
}
