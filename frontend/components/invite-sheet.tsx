"use client";
import { IconUserPlus } from "@tabler/icons-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { inviteMember } from "@/lib/actions";

const options = [
  ["all", "All projects", "Access every project in this workspace, including new ones."],
  ["selected", "Selected projects", "Only access the projects you choose."],
] as const;

// The action redirects back to /members (?sent=1 or ?error=), which also closes the sheet.
export function InviteSheet({ projects }: { projects: { id: number; name: string }[] }) {
  const [access, setAccess] = useState<"all" | "selected">("all");
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button size="sm" variant="outline"><IconUserPlus />Invite member</Button>
      </SheetTrigger>
      <SheetContent className="lg:max-w-md">
        <SheetHeader>
          <SheetTitle className="text-xl">Invite Team Member</SheetTitle>
          <SheetDescription className="sr-only">They get an email with a link to join this workspace.</SheetDescription>
        </SheetHeader>
        <form action={inviteMember} className="flex flex-col gap-6 px-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="invite-email">Email</Label>
            <Input id="invite-email" type="email" name="email" placeholder="colleague@company.com" required maxLength={255} />
          </div>
          <fieldset className="flex flex-col gap-3">
            <legend className="font-medium">Project access</legend>
            <p className="text-muted-foreground">Choose which projects this person can see.</p>
            {options.map(([value, label, hint]) => (
              <label key={value} className="flex cursor-pointer items-start gap-3">
                <input type="radio" name="access" value={value} checked={access === value} onChange={() => setAccess(value)} className="mt-1 size-4 accent-primary" />
                <span><span className="block font-medium">{label}</span><span className="text-muted-foreground">{hint}</span></span>
              </label>
            ))}
            {access === "selected" && (
              <div className="ml-7 flex flex-col gap-2 rounded-lg border p-3">
                {projects.length === 0 && <span className="text-muted-foreground">No projects yet.</span>}
                {projects.map((p) => (
                  <label key={p.id} className="flex items-center gap-2">
                    <input type="checkbox" name="projectIds" value={p.id} className="size-4 accent-primary" />{p.name}
                  </label>
                ))}
              </div>
            )}
          </fieldset>
          <SheetFooter className="flex-row justify-end border-t px-0 pt-4">
            <SheetClose asChild><Button type="button" variant="outline">Cancel</Button></SheetClose>
            <Button type="submit">Send Invitation</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
