import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createWorkspace } from "@/lib/actions";

const SIZES = [{ value: "1-10", label: "1–10 people" }, { value: "10-100", label: "10–100 people" }, { value: "100+", label: "100+ people" }];
const TYPES = [{ value: "crm", label: "CRM" }, { value: "productivity", label: "Productivity" }, { value: "finance", label: "Finance" }, { value: "ai_automation", label: "AI / Automation" }];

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
                <SelectContent>{SIZES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
              </Select>
              <Select name="type" defaultValue="productivity" required>
                <SelectTrigger aria-label="Workspace type" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{TYPES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </CardContent>
          <CardFooter><Button type="submit" className="w-full">Create workspace</Button></CardFooter>
        </Card>
      </form>
    </main>
  );
}
