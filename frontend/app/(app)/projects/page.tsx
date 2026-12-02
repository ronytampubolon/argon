import { IconLayoutDashboard } from "@tabler/icons-react";
import Link from "next/link";
import { api, type Project, type Task } from "@/lib/api";

export default async function Page() {
  const projects = await api<Project[]>("/projects");
  const withTasks = await Promise.all(projects.map(async (p) => ({ p, tasks: await api<Task[]>(`/projects/${p.id}/tasks`) })));
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
      <h1 className="text-xl font-semibold">All projects</h1>
      {projects.length === 0 && <p className="text-muted-foreground">No projects yet. Create one from the sidebar.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {withTasks.map(({ p, tasks }) => {
          const pct = tasks.length ? Math.round((tasks.filter((t) => t.status === "done").length / tasks.length) * 100) : 0;
          return (
            <Link key={p.id} href={`/projects/${p.id}`} className="flex flex-col gap-3 rounded-xl border p-4 hover:bg-muted/50">
              <span className="flex items-center gap-2 font-medium"><IconLayoutDashboard className="text-muted-foreground" />{p.name}<span className="ml-auto text-sm font-normal text-muted-foreground">{pct}%</span></span>
              {p.description && <span className="line-clamp-2 text-sm text-muted-foreground">{p.description}</span>}
              <span className="h-1.5 rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></span>
              <span className="text-sm text-muted-foreground">{tasks.length} tasks</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
