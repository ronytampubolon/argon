import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { api, STATUS_LABEL, type Task } from "@/lib/api";
import { dueText } from "@/lib/format";

export default async function Page() {
  const tasks = await api<Task[]>("/me/tasks");
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
      <h1 className="text-xl font-semibold">My Task</h1>
      {tasks.length === 0 && <p className="text-muted-foreground">Nothing assigned to you.</p>}
      <ul className="divide-y rounded-lg border">
        {tasks.map((t) => (
          <li key={t.id}>
            <Link href={`/tasks/${t.id}`} className="flex items-center justify-between gap-4 p-3 hover:bg-accent">
              <span className="truncate">{t.title}</span>
              <span className="flex shrink-0 items-center gap-3 text-sm text-muted-foreground">
                <Badge variant="secondary">{STATUS_LABEL[t.status]}</Badge>
                {dueText(t.dueDate)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
