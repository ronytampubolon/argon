"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

// BlockNote needs the browser, so it is loaded client-side only.
const BlockEditor = dynamic(() => import("@/components/block-editor"), {
  ssr: false,
  loading: () => <div className="min-h-64 rounded-md border" />,
});

const EMPTY = '{"type":"doc","blocks":[]}';

export function DocEditor({
  action,
  title = "",
  content = EMPTY,
  submit,
  saved,
}: {
  action: (f: FormData) => Promise<void>;
  title?: string;
  content?: string;
  submit: string;
  saved?: string; // toast text when the action returns without redirecting (edit)
}) {
  const [json, setJson] = useState(content);
  return (
    <form
      action={async (f) => {
        await action(f);
        if (saved) toast.success(saved);
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-row justify-between">
        <input name="title" aria-label="Title" defaultValue={title} placeholder="Document title" required maxLength={255} className="w-10/12 bg-transparent font-heading text-3xl font-bold tracking-tight outline-none placeholder:text-muted-foreground/60" />
        <Button type="submit" className="self-start">{submit}</Button>
      </div>
      <BlockEditor content={content} onChange={setJson} />
      <input type="hidden" name="content" value={json} />

    </form>
  );
}
