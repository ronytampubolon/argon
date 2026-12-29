"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createToken } from "@/lib/actions";

export function TokenForm({ url }: { url: string }) {
  const [token, action, pending] = useActionState(createToken, "");
  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex gap-2">
        <Input name="name" placeholder="Token name, e.g. My laptop" aria-label="Token name" required maxLength={64} />
        <Button type="submit" disabled={pending}>Create token</Button>
      </form>
      {token && (
        <div role="status" className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
          <p className="font-medium">Copy your token now. It is not shown again.</p>
          <code className="break-all rounded bg-muted p-2 select-all">{token}</code>
          <p className="text-muted-foreground">To connect Claude Code, run:</p>
          <code className="break-all rounded bg-muted p-2 select-all">{`claude mcp add --transport http argon ${url} --header "Authorization: Bearer ${token}"`}</code>
        </div>
      )}
    </div>
  );
}
