import { IconLayoutDashboard } from "@tabler/icons-react";
import Link from "next/link";
import { TaskFormSheet } from "@/components/task-form-sheet";
import { createTask } from "@/lib/actions";
import { api, STATUS_LABEL, type Activity, type Me, type Member, type Project, type Status, type Task } from "@/lib/api";
import { ago, dueText } from "@/lib/format";
import { cn } from "@/lib/utils";

type Day = { day: string; date: string; counts: Partial<Record<Status, number>> };

const initials = (s: string) => s.slice(0, 2).toUpperCase();

function Heading({ title, hint, href, link }: { title: string; hint?: string; href?: string; link?: string }) {
  return (
    <div className="flex items-baseline justify-between border-b pb-3">
      <h2 className="text-base font-semibold">{title} {hint && <span className="ml-1 text-sm font-normal text-muted-foreground">{hint}</span>}</h2>
      {href && <Link href={href} className="text-sm text-muted-foreground hover:text-foreground">{link}</Link>}
    </div>
  );
}

function describe(a: Activity) {
  if (a.type === "project_created") return "created this project";
  if (a.type === "comment_added") return "commented on a task";
  const label = (s?: string) => STATUS_LABEL[s as Status] ?? "?";
  return `changed status from ${label(a.meta?.from)} to ${label(a.meta?.to)}`;
}

export default async function Page() {
  const [week, me, projects, mine, members] = await Promise.all([
    api<Day[]>("/me/stats/week"),
    api<Me>("/me"),
    api<Project[]>("/projects"),
    api<Task[]>("/me/tasks"),
    api<Member[]>("/workspaces/members"),
  ]);
  // shortcut: one request pair per project, no workspace-wide feed endpoint; add one if projects grow past ~20
  const perProject = await Promise.all(
    projects.map(async (p) => ({ p, tasks: await api<Task[]>(`/projects/${p.id}/tasks`), acts: await api<Activity[]>(`/projects/${p.id}/activities`) })),
  );
  const feed = perProject
    .flatMap(({ p, acts }) => acts.map((a) => ({ ...a, project: p.name })))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 8);
  const upNext = mine.filter((t) => t.status !== "done").slice(0, 5);
  const projectName = (id: number) => projects.find((p) => p.id === id)?.name ?? "";

  const now = new Date();
  const greeting = now.getHours() < 12 ? "Good morning" : now.getHours() < 18 ? "Good afternoon" : "Good evening";
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
          <h1 className="text-4xl font-semibold tracking-tight">{greeting}{me.name ? `, ${me.name.split(" ")[0]}` : ""}</h1>
        </div>
        {/* the sheet needs a target project: first one */}
        {projects[0] && <TaskFormSheet trigger="New task" title="New Task" project={projects[0].name} withStatus submit="Create Task" action={createTask.bind(null, projects[0].id)} members={members} />}
      </header>

      <div className="grid grid-cols-2 overflow-hidden rounded-2xl border md:grid-cols-4 xl:grid-cols-7">
        {week.map((d) => {
          const today = d.date === todayKey;
          const n = Number(d.date.slice(8));
          return (
            <div key={d.date} className={cn("flex min-h-36 flex-col gap-2 border-r border-b p-3 text-sm last:border-r-0", today && "bg-muted")}>
              <span className={today ? "font-semibold" : "text-muted-foreground"}>{today ? "Today" : `${d.day.slice(0, 3)} `}{!today && <span className="ml-0.5 text-muted-foreground/70">{n}</span>}</span>
              {Object.entries(d.counts).map(([s, c]) => <span key={s} className="text-xs text-muted-foreground">{c} {STATUS_LABEL[s as Status]}</span>)}
            </div>
          );
        })}
      </div>

      <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="flex flex-col gap-10">
          <section className="flex flex-col">
            <Heading title="Up next" hint={`${mine.filter((t) => t.status !== "done").length} assigned to you`} href="/my-tasks" link="View all" />
            {upNext.length === 0 && <p className="py-4 text-sm text-muted-foreground">Nothing assigned to you.</p>}
            {upNext.map((t) => (
              <Link key={t.id} href={`/tasks/${t.id}`} className="flex items-center gap-4 border-b py-3 text-sm hover:bg-muted/50">
                <span className="size-4 shrink-0 rounded-full border-2" />
                <span className="flex-1 truncate">{t.title}</span>
                <span className="hidden text-muted-foreground sm:inline">{STATUS_LABEL[t.status]} · {dueText(t.dueDate)}</span>
                <span className="text-muted-foreground">{projectName(t.projectId)}</span>
              </Link>
            ))}
          </section>

          <section className="flex flex-col gap-4">
            <Heading title="Your projects" href="/projects" link="All projects" />
            <div className="flex flex-wrap gap-4">
              {perProject.map(({ p, tasks }) => {
                const pct = tasks.length ? Math.round((tasks.filter((t) => t.status === "done").length / tasks.length) * 100) : 0;
                return (
                  <Link key={p.id} href={`/projects/${p.id}`} className="flex w-64 flex-col gap-3 rounded-xl border p-4 hover:bg-muted/50">
                    <span className="flex items-center gap-2 font-medium"><IconLayoutDashboard className="text-muted-foreground" />{p.name}<span className="ml-auto text-sm font-normal text-muted-foreground">{pct}%</span></span>
                    <span className="h-1.5 rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></span>
                    <span className="text-sm text-muted-foreground">{tasks.length} tasks</span>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>

        <section className="flex flex-col">
          <h2 className="border-b pb-3 text-base font-semibold">Activity</h2>
          {feed.length === 0 && <p className="py-4 text-sm text-muted-foreground">No activity yet.</p>}
          <ul className="flex flex-col gap-5 pt-5">
            {feed.map((a) => {
              const who = a.actorName ?? a.actorEmail;
              return (
                <li key={a.id} className="flex gap-3 text-sm">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-medium">{initials(who)}</span>
                  <div className="min-w-0">
                    <p><span className="font-medium">{who.split(" ")[0]}</span> <span className="text-muted-foreground">{describe(a)}</span></p>
                    <p className="truncate text-muted-foreground">{a.taskTitle ? `${a.taskTitle} · ` : ""}{a.project} · {ago(a.createdAt)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
