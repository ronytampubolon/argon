import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sign up", alternates: { canonical: "/sign-up" } };

export default function Page() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <Suspense>
        <SignUp />
      </Suspense>
    </main>
  );
}
