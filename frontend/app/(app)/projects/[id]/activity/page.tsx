import Link from "next/link";
import { api, STATUS_LABEL, type Activity } from "@/lib/api";

function describe(a: Activity) {
  const task = a.taskId && a.taskTitle ? <Link href={`/tasks/${a.taskId}`} className="font-medium hover:underline">{a.taskTitle}</Link> : "a deleted task";
  if (a.type === "project_created") return <>created this project</>;
  if (a.type === "comment_added") return <>commented on {task}</>;
  return <>moved {task} from {STATUS_LABEL[a.meta?.from as keyof typeof STATUS_LABEL] ?? "?"} to {a.meta?.to ? STATUS_LABEL[a.meta.to] : "?"}</>;
}

export default async function Page({ params }: PageProps<"/projects/[id]/activity">) {
  const { id } = await params;
  const items = await api<Activity[]>(`/projects/${id}/activities`);
  return (
    <ul className="flex flex-col gap-2 text-sm">
      {items.map((a) => (
        <li key={a.id} className="rounded-md border p-3">
          <span className="font-medium">{a.actorName ?? a.actorEmail}</span> {describe(a)}
          <span className="ml-2 text-xs text-muted-foreground">{new Date(a.createdAt).toLocaleString()}</span>
        </li>
      ))}
    </ul>
  );
}
