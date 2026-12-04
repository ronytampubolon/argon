import { auth } from "@clerk/nextjs/server";
import { SignOutButton } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { acceptInvitation, joinWorkspace } from "@/lib/actions";
import { api, ApiError } from "@/lib/api";

async function Form({ params, searchParams }: Pick<PageProps<"/invitation/accept/[code]">, "params" | "searchParams">) {
  const { code } = await params;
  const { error } = await searchParams;
  let inv: { email: string; workspaceName: string; existingAccount: boolean };
  try {
    inv = await api(`/invitations/${encodeURIComponent(code)}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return <p>This invitation is invalid or has expired.</p>;
    throw e;
  }
  if (inv.existingAccount) {
    // They already have an Argon account: sign in as the invited email, then join with one click.
    const back = `/invitation/accept/${code}`;
    const signedIn = !!(await auth()).userId;
    const email = signedIn ? (await api<{ user: { email: string } }>("/auth/sync", { method: "POST" })).user.email : null;
    const matches = email?.toLowerCase() === inv.email.toLowerCase();
    return (
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Join {inv.workspaceName}</CardTitle>
          <CardDescription>
            {!signedIn ? `You already have an account for ${inv.email}. Sign in to join.` : matches ? `You are signed in as ${email}.` : `This invitation is for ${inv.email}, but you are signed in as ${email}. Sign out and sign in with ${inv.email}.`}
          </CardDescription>
        </CardHeader>
        {typeof error === "string" && <CardContent><p role="alert" className="text-sm text-destructive">{error}</p></CardContent>}
        <CardFooter>
          {!signedIn ? (
            <Button asChild className="w-full"><Link href={`/sign-in?redirect_url=${encodeURIComponent(back)}`}>Sign in to join</Link></Button>
          ) : matches ? (
            <form action={joinWorkspace.bind(null, code)} className="w-full"><Button type="submit" className="w-full">Join {inv.workspaceName}</Button></form>
          ) : (
            <SignOutButton redirectUrl={back}><Button variant="outline" className="w-full">Sign out</Button></SignOutButton>
          )}
        </CardFooter>
      </Card>
    );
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
