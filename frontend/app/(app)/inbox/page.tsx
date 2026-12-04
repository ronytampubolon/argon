import { IconArrowsExchange, IconAt, IconBell, IconInbox, IconListCheck, IconUserCheck, IconUserMinus, IconUserPlus } from "@tabler/icons-react";
import Link from "next/link";
import { InboxActions } from "@/components/inbox-actions";
import { Button } from "@/components/ui/button";
import { openNotification } from "@/lib/actions";
import { api, type AppNotification } from "@/lib/api";
import { ago } from "@/lib/format";
import { cn } from "@/lib/utils";

const TABS = [{ id: "all", label: "All" }, { id: "unread", label: "Unread" }, { id: "mentions", label: "Mentions" }] as const;
const ICON = { workspace_created: IconBell, task_assigned: IconUserCheck, mention: IconAt, status_changed: IconArrowsExchange, backlog_moved: IconListCheck, member_joined: IconUserPlus, project_removed: IconUserMinus };

export default async function Page({ searchParams }: PageProps<"/inbox">) {
  const sp = await searchParams;
  const tab = TABS.find((t) => t.id === sp.tab)?.id ?? "all";
  const all = await api<AppNotification[]>("/notifications");
  const items = all.filter((n) => (tab === "unread" ? !n.readAt : tab === "mentions" ? n.type === "mention" : true));
  const selected = all.find((n) => String(n.id) === sp.id);
  const today = new Date().toDateString();
  const groups = [
    { name: "Today", rows: items.filter((n) => new Date(n.createdAt).toDateString() === today) },
    { name: "Earlier", rows: items.filter((n) => new Date(n.createdAt).toDateString() !== today) },
  ].filter((g) => g.rows.length);

  return (
    <div className="grid min-h-[calc(100svh-7rem)] overflow-hidden rounded-2xl border lg:grid-cols-[24rem_1fr]">
      <section className={cn("flex flex-col border-b lg:border-r lg:border-b-0", selected && "hidden lg:flex")}>
        <div className="flex items-center justify-between gap-2 border-b p-3">
          <nav aria-label="Filter notifications" className="flex rounded-xl bg-muted p-1 text-sm">
            {TABS.map((t) => (
              <Link key={t.id} href={`/inbox?tab=${t.id}`} aria-current={tab === t.id ? "page" : undefined} className={cn("rounded-lg px-3 py-1", tab === t.id ? "bg-background font-medium shadow-xs" : "text-muted-foreground hover:text-foreground")}>{t.label}</Link>
            ))}
          </nav>
          <InboxActions hasUnread={all.some((n) => !n.readAt)} hasAny={all.length > 0} />
        </div>
        {groups.length === 0 && <p className="p-6 text-sm text-muted-foreground">{tab === "all" ? "No notifications yet." : "Nothing here."}</p>}
        {groups.map((g) => (
          <div key={g.name} className="flex flex-col gap-1 p-3">
            <h2 className="px-2 py-1 text-sm text-muted-foreground">{g.name}</h2>
            {g.rows.map((n) => {
              const Icon = ICON[n.type];
              return (
                <form key={n.id} action={openNotification.bind(null, n.id, tab)}>
                  <button type="submit" className={cn("flex w-full gap-3 rounded-xl p-2 text-left hover:bg-muted/60", selected?.id === n.id && "bg-muted")}>
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted"><Icon className="size-4 text-muted-foreground" /></span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={cn("flex items-center gap-2 truncate", !n.readAt && "font-medium")}>{!n.readAt && <span aria-label="Unread" className="size-2 shrink-0 rounded-full bg-primary" />}{n.title}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{ago(n.createdAt)}</span>
                      </span>
                      <span className="truncate text-sm text-muted-foreground">{n.body}</span>
                    </span>
                  </button>
                </form>
              );
            })}
          </div>
        ))}
      </section>

      <section className={cn("flex flex-col", !selected && "hidden lg:flex")}>
        {selected ? (
          <div className="flex flex-col gap-4 p-6">
            <Button asChild variant="ghost" size="sm" className="self-start lg:hidden"><Link href={`/inbox?tab=${tab}`}>← Back</Link></Button>
            <h1 className="font-heading text-2xl font-semibold tracking-tight">{selected.title}</h1>
            <p className="text-sm text-muted-foreground">{selected.actorName ?? selected.actorEmail ?? "Argon"} · {ago(selected.createdAt)}</p>
            <p className="whitespace-pre-wrap">{selected.body}</p>
            {selected.taskId && <Button asChild className="self-start"><Link href={`/tasks/${selected.taskId}`}>Open task</Link></Button>}
            {selected.type === "member_joined" && <Button asChild className="self-start"><Link href="/members">View members</Link></Button>}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-muted-foreground">
            <IconInbox className="size-8" />
            <p>Select a notification to read it</p>
          </div>
        )}
      </section>
    </div>
  );
}
