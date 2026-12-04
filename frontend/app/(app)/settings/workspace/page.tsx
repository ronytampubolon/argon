import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { updateWorkspace } from "@/lib/actions";
import { api, WORKSPACE_SIZES, WORKSPACE_TYPES, type Workspace } from "@/lib/api";

export default async function Page() {
  const ws = await api<Workspace>("/workspaces/current");
  const isAdmin = ws.role === "admin";
  return (
    <form action={updateWorkspace}>
      <Card>
        <CardHeader>
          <CardTitle>Workspace</CardTitle>
          <CardDescription>{isAdmin ? "Details of this workspace. Everyone in it can see them." : "Only admins can change these details."}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Input name="name" defaultValue={ws.name} aria-label="Workspace name" placeholder="Workspace name" required maxLength={255} disabled={!isAdmin} />
          <Textarea name="description" defaultValue={ws.description ?? ""} aria-label="Description" placeholder="What does your workspace do?" maxLength={1000} disabled={!isAdmin} />
          <div className="grid grid-cols-2 gap-3">
            <Select name="size" defaultValue={ws.size ?? undefined} disabled={!isAdmin}>
              <SelectTrigger aria-label="Organization size" className="w-full"><SelectValue placeholder="Organization size" /></SelectTrigger>
              <SelectContent>{WORKSPACE_SIZES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
            <Select name="type" defaultValue={ws.type ?? undefined} disabled={!isAdmin}>
              <SelectTrigger aria-label="Workspace type" className="w-full"><SelectValue placeholder="Workspace type" /></SelectTrigger>
              <SelectContent>{WORKSPACE_TYPES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- user-supplied link, no next/image domain config */}
            {ws.iconUrl && <img src={ws.iconUrl} alt="" referrerPolicy="no-referrer" className="size-10 shrink-0 rounded-full border object-cover" />}
            <Input type="url" name="iconUrl" defaultValue={ws.iconUrl ?? ""} aria-label="Icon URL" placeholder="Icon image link, https://… (empty = default icon)" maxLength={512} pattern="https://.*" title="An https:// link to an image" disabled={!isAdmin} />
          </div>
          <p className="text-xs text-muted-foreground">Paste a link to an image you host. Argon does not store images, it only shows the link in the sidebar.</p>
        </CardContent>
        {isAdmin && <CardFooter className="justify-end"><Button type="submit">Save</Button></CardFooter>}
      </Card>
    </form>
  );
}
