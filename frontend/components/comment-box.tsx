"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Member } from "@/lib/constants";

// A comment field that suggests teammates after "@". The backend matches "@Full Name" / "@email" in the text.
export function CommentBox({ action, members }: { action: (f: FormData) => Promise<void>; members: Member[] }) {
  const [text, setText] = useState("");
  const query = /(?:^|\s)@([^@\n]{0,40})$/.exec(text)?.[1];
  const matches = query === undefined ? [] : members.filter((m) => (m.name ?? m.email).toLowerCase().includes(query.toLowerCase())).slice(0, 5);
  return (
    <form action={async (f) => { await action(f); setText(""); }} className="flex flex-col gap-2">
      <Textarea name="body" value={text} onChange={(e) => setText(e.target.value)} placeholder="Leave a comment… use @ to mention someone" required maxLength={5000} className="rounded-xl" />
      {matches.length > 0 && (
        <ul aria-label="Mention suggestions" className="flex flex-wrap gap-1">
          {matches.map((m) => (
            <li key={m.id}><Button type="button" size="xs" variant="outline" onClick={() => setText(text.replace(/@([^@\n]{0,40})$/, `@${m.name ?? m.email} `))}>@{m.name ?? m.email}</Button></li>
          ))}
        </ul>
      )}
      <Button type="submit" className="self-end">Comment</Button>
    </form>
  );
}
