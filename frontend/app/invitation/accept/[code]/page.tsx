import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { acceptInvitation } from "@/lib/actions";
import { api, ApiError } from "@/lib/api";

async function Form({ params, searchParams }: Pick<PageProps<"/invitation/accept/[code]">, "params" | "searchParams">) {
  const { code } = await params;
  const { error } = await searchParams;
  let inv: { email: string; workspaceName: string };
  try {
    inv = await api(`/invitations/${encodeURIComponent(code)}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return <p>This invitation is invalid or has expired.</p>;
    throw e;
  }
  return (
    <form action={acceptInvitation.bind(null, code)} className="w-full max-w-sm">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Join {inv.workspaceName}</CardTitle>
          <CardDescription>Create your account for {inv.email}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {typeof error === "string" && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Input name="name" placeholder="Your name" required maxLength={255} />
          <Input name="password" type="password" placeholder="Password (min 8 characters)" required minLength={8} maxLength={128} autoComplete="new-password" />
        </CardContent>
        <CardFooter><Button type="submit" className="w-full">Accept invitation</Button></CardFooter>
      </Card>
    </form>
  );
}

export default function Page(props: PageProps<"/invitation/accept/[code]">) {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Suspense>
        <Form params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
