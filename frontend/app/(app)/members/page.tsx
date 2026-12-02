import { IconShieldCheck } from "@tabler/icons-react";
import { ConfirmButton } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { InviteSheet } from "@/components/invite-sheet";
import { RoleSelect } from "@/components/role-select";
import { removeMember, revokeInvitation } from "@/lib/actions";
import { api, type Invitation, type Me, type Member, type Project } from "@/lib/api";

const row = "grid grid-cols-[1fr_9rem_8rem_8rem_5rem] items-center gap-4 border-b px-4 py-3";
const joined = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export default async function Page() {
  const [me, members] = await Promise.all([api<Me>("/me"), api<Member[]>("/workspaces/members")]);
  const isAdmin = me.role === "admin";
  const pending = isAdmin ? await api<Invitation[]>("/workspaces/invitations") : [];
  const projects = isAdmin ? await api<Project[]>("/projects") : [];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Members</h1>
        {isAdmin && <InviteSheet projects={projects.map(({ id, name }) => ({ id, name }))} />}
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-176">
          <div className={`${row} text-sm font-medium`}><span>Name</span><span>Role</span><span>Projects</span><span>Joined</span><span /></div>
          {members.map((m) => {
            const who = m.name ?? m.email;
            return (
              <div key={m.id} className={row}>
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">{who.slice(0, 2).toUpperCase()}</span>
                  <div className="min-w-0 leading-tight">
                    <p className="truncate font-medium">{who}{m.id === me.id && <span className="ml-2 text-sm font-normal text-muted-foreground">(You)</span>}</p>
                    <p className="truncate text-sm text-muted-foreground">{m.email}</p>
                  </div>
                </div>
                <div>
                  {isAdmin && m.id !== me.id ? <RoleSelect userId={m.id} role={m.role} /> : (
                    <Badge variant="outline">{m.role === "admin" && <IconShieldCheck />}{m.role === "admin" ? "Admin" : "Member"}</Badge>
                  )}
                </div>
                <span className="text-muted-foreground">{m.role === "admin" || m.accessAll ? "All projects" : "Selected projects"}</span>
                <span className="text-muted-foreground">{joined(m.joinedAt)}</span>
                <div className="text-right">
                  {isAdmin && m.id !== me.id && <ConfirmButton size="xs" variant="ghost" label="Remove" title={`Remove ${who}?`} description="They lose access to the workspace and are unassigned from their tasks." confirm="Remove" action={removeMember.bind(null, m.id)} />}
                </div>
              </div>
            );
          })}
          {pending.map((i) => (
            <div key={i.id} className={row}>
              <span className="truncate">{i.email}</span>
              <div><Badge variant="secondary">Pending</Badge></div>
              <span className="text-muted-foreground">{i.accessAll ? "All projects" : "Selected projects"}</span><span className="text-muted-foreground">Expires {joined(i.expiresAt)}</span>
              <div className="text-right"><ConfirmButton size="xs" variant="ghost" label="Revoke" title={`Revoke the invitation for ${i.email}?`} description="The invitation link stops working." confirm="Revoke" action={revokeInvitation.bind(null, i.id)} /></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
