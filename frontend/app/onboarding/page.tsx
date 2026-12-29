import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createWorkspace } from "@/lib/actions";
import { api, WORKSPACE_SIZES, WORKSPACE_TYPES, type WorkspaceSummary } from "@/lib/api";


export const metadata: Metadata = { title: "Create a workspace", robots: { index: false, follow: false } };

// A user who already has a workspace may add another, so they get a way back.
async function Cancel() {
  const existing = await api<WorkspaceSummary[]>("/workspaces");
  return existing.length > 0 ? <Button asChild variant="ghost" className="w-full"><Link href="/dashboard">Cancel</Link></Button> : null;
}

export default function Page() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form action={createWorkspace} className="w-full max-w-md">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Create your workspace</CardTitle>
            <CardDescription>You can invite your team afterwards.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Input name="name" placeholder="Workspace name" aria-label="Workspace name" required maxLength={255} />
            <Textarea name="description" placeholder="What does your workspace do? (optional)" aria-label="Workspace description" maxLength={1000} />
            <div className="grid grid-cols-2 gap-3">
              <Select name="size" defaultValue="1-10" required>
                <SelectTrigger aria-label="Organization size" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{WORKSPACE_SIZES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
              </Select>
              <Select name="type" defaultValue="productivity" required>
                <SelectTrigger aria-label="Workspace type" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{WORKSPACE_TYPES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-2">
            <Button type="submit" className="w-full">Create workspace</Button>
            <Suspense><Cancel /></Suspense>
          </CardFooter>
        </Card>
      </form>
    </main>
  );
}
