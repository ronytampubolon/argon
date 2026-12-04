import { ConfirmButton } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { removeProjectMember } from "@/lib/actions";
import { api, type Me } from "@/lib/api";

type ProjectMember = { id: number; name: string | null; email: string; role: string; access: "all" | "project" };

export default async function Page({ params }: PageProps<"/projects/[id]/members">) {
  const { id } = await params;
  const [me, members] = await Promise.all([api<Me>("/me"), api<ProjectMember[]>(`/projects/${id}/members`)]);
  const isAdmin = me.role === "admin";
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{members.length} {members.length === 1 ? "person" : "people"} can see this project.</p>
      <ul className="divide-y rounded-lg border">
        {members.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 p-3 text-sm">
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-medium">{m.name ?? m.email}{m.id === me.id && <span className="ml-2 font-normal text-muted-foreground">(You)</span>}</span>
              <span className="block truncate text-muted-foreground">{m.email}</span>
            </span>
            <span className="flex items-center gap-2">
              <Badge variant="secondary" className="capitalize">{m.role}</Badge>
              <Badge variant="outline">{m.access === "all" ? "All projects" : "This project"}</Badge>
              {/* only people given this project one by one can be removed; admins and all-project members see everything */}
              {isAdmin && m.access === "project" && (
                <ConfirmButton size="xs" variant="ghost" label="Remove" title={`Remove ${m.name ?? m.email} from this project?`} description="They will no longer see this project and will be told in their inbox." confirm="Remove" action={removeProjectMember.bind(null, Number(id), m.id, "members")} />
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
