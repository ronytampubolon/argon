import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { deleteAccount, updateEmailNotifications, updateName, uploadAvatar } from "@/lib/actions";
import { api, type Me } from "@/lib/api";

export default async function Page() {
  const me = await api<Me>("/me");
  return (
    <div className="flex flex-col gap-6">
      <form action={uploadAvatar}>
        <Card>
          <CardHeader>
            <CardTitle>Avatar</CardTitle>
            <CardDescription>Images up to 2MB.</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- Clerk-hosted URL, no next/image domain config needed */}
            {me.avatarUrl && <img src={me.avatarUrl} alt="" className="size-14 rounded-full object-cover" />}
            <Input type="file" name="file" accept="image/*" required />
          </CardContent>
          <CardFooter className="justify-end"><Button type="submit">Upload</Button></CardFooter>
        </Card>
      </form>

      <form action={updateName}>
        <Card>
          <CardHeader>
            <CardTitle>Name</CardTitle>
            <CardDescription>{me.email}</CardDescription>
          </CardHeader>
          <CardContent><Input name="name" defaultValue={me.name ?? ""} aria-label="Name" required maxLength={255} /></CardContent>
          <CardFooter className="justify-end"><Button type="submit">Save</Button></CardFooter>
        </Card>
      </form>

      <form action={updateEmailNotifications}>
        <Card>
          <CardHeader>
            <CardTitle>Email notifications</CardTitle>
            <CardDescription>Get an email when a task is assigned to you or someone mentions you in a comment. Status changes and backlog moves only appear in your inbox.</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-3 text-sm">
            <Switch id="emailNotifications" name="emailNotifications" defaultChecked={me.emailNotifications} />
            <label htmlFor="emailNotifications">Send me email notifications</label>
          </CardContent>
          <CardFooter className="justify-end"><Button type="submit">Save</Button></CardFooter>
        </Card>
      </form>

      <form action={deleteAccount}>
        <Card className="ring-destructive/40">
          <CardHeader>
            <CardTitle className="text-destructive">Delete account</CardTitle>
            <CardDescription>
              Removes your login and your access to the workspace. Your comments and activity stay, shown as &quot;Deleted user&quot;. Type DELETE to confirm.
            </CardDescription>
          </CardHeader>
          <CardContent><Input name="confirm" placeholder="DELETE" aria-label="Type DELETE to confirm" required /></CardContent>
          <CardFooter className="justify-end"><Button type="submit" variant="destructive">Delete account</Button></CardFooter>
        </Card>
      </form>
    </div>
  );
}
