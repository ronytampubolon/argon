import { ConfirmButton } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { NONE } from "@/components/task-form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { inviteMember, removeProjectMember, updateProject } from "@/lib/actions";
import { api, folderOptions, type Folder, type Me, type Project } from "@/lib/api";

type ProjectMember = { id: number; name: string | null; email: string; role: string; access: "all" | "project" };

export default async function Page({ params }: PageProps<"/projects/[id]/settings">) {
  const { id } = await params;
  const [me, project, members, folders] = await Promise.all([
    api<Me>("/me"),
    api<Project>(`/projects/${id}`),
    api<ProjectMember[]>(`/projects/${id}/members`),
    api<Folder[]>("/folders"),
  ]);
  const isAdmin = me.role === "admin";

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <form action={updateProject.bind(null, project.id)}>
        <Card>
          <CardHeader>
            <CardTitle>General</CardTitle>
            <CardDescription>The project name, key, folder and description.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Input name="name" defaultValue={project.name} aria-label="Project name" placeholder="Project name" required maxLength={255} disabled={!isAdmin} />
            <Input name="key" defaultValue={project.key ?? ""} aria-label="Project key" placeholder="Key (e.g. ABC)" pattern="[A-Za-z][A-Za-z0-9]{1,9}" maxLength={10} disabled={!isAdmin} className="uppercase" />
            <Select name="folderId" defaultValue={String(project.folderId ?? NONE)} disabled={!isAdmin}>
              <SelectTrigger aria-label="Folder" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>No folder</SelectItem>
                {folderOptions(folders).map((o) => <SelectItem key={o.id} value={String(o.id)}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Textarea name="description" defaultValue={project.description ?? ""} aria-label="Description" placeholder="Description" maxLength={5000} disabled={!isAdmin} />
          </CardContent>
          {isAdmin && <CardFooter className="justify-end"><Button type="submit">Save</Button></CardFooter>}
        </Card>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
          <CardDescription>{members.length} people can see this project.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y rounded-lg border">
            {members.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <span className="min-w-0 leading-tight">
                  <span className="block truncate font-medium">{m.name ?? m.email}{m.id === me.id && <span className="ml-2 font-normal text-muted-foreground">(You)</span>}</span>
                  <span className="block truncate text-muted-foreground">{m.email}</span>
                </span>
                <span className="flex items-center gap-2">
                  <Badge variant="outline">{m.access === "all" ? "All projects" : "This project"}</Badge>
                  {isAdmin && m.access === "project" && (
                    <ConfirmButton size="xs" variant="ghost" label="Remove" title={`Remove ${m.name ?? m.email} from this project?`} description="They will no longer see this project." confirm="Remove" action={removeProjectMember.bind(null, project.id, m.id)} />
                  )}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {isAdmin && (
        <form id="invite" action={inviteMember} className="scroll-mt-6">
          <input type="hidden" name="back" value={`/projects/${project.id}/settings`} />
          <input type="hidden" name="access" value="selected" />
          <input type="hidden" name="projectIds" value={project.id} />
          <Card>
            <CardHeader>
              <CardTitle>Invite member to this project</CardTitle>
              <CardDescription>They will only see this project.</CardDescription>
            </CardHeader>
            <CardContent>
              <Input type="email" name="email" placeholder="colleague@company.com" aria-label="Email" required maxLength={255} />
            </CardContent>
            <CardFooter className="justify-end"><Button type="submit">Send invitation</Button></CardFooter>
          </Card>
        </form>
      )}
    </div>
  );
}
