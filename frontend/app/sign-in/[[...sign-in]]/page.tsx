import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sign in", alternates: { canonical: "/sign-in" } };

export default function Page() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <Suspense>
        <SignIn />
      </Suspense>
    </main>
  );
}
