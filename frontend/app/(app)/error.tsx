"use client";
import { Button } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Server error messages are redacted in production; digest lets you find the log line.
  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">The item may not exist or you may not have access. {error.digest && `Ref: ${error.digest}`}</p>
      <Button size="sm" onClick={reset}>Try again</Button>
    </div>
  );
}
