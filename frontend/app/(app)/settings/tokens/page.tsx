import { ConfirmButton } from "@/components/confirm-dialog";
import { TokenForm } from "@/components/token-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { revokeToken } from "@/lib/actions";
import { api, type ApiToken } from "@/lib/api";

const day = (d: string) => new Date(d).toLocaleDateString("en-US", { dateStyle: "medium" });

export default async function Page() {
  const tokens = await api<ApiToken[]>("/tokens");
  return (
    <Card>
      <CardHeader>
        <CardTitle>MCP access tokens</CardTitle>
        <CardDescription>A token lets an AI tool read, create, update and comment on tasks in this workspace as you. Tokens expire after 90 days.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {/* shortcut: assumes MCP clients reach the API at API_URL; add a public MCP URL setting if that is an internal address */}
        <TokenForm url={`${process.env.API_URL}/api/mcp`} />
        {tokens.length === 0 && <p className="text-sm text-muted-foreground">No tokens yet.</p>}
        <ul className="flex flex-col divide-y">
          {tokens.map((t) => {
            const expired = new Date(t.expiresAt) < new Date();
            return (
              <li key={t.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{t.name}</p>
                  <p className="text-muted-foreground">Created {day(t.createdAt)} · {expired ? "Expired" : "Expires"} {day(t.expiresAt)}</p>
                </div>
                <ConfirmButton label="Revoke" confirm="Revoke" title={`Revoke "${t.name}"?`} description="Tools using this token lose access at once." action={revokeToken.bind(null, t.id)} />
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
