"use client";
import { useTheme } from "next-themes";
import type { PartialBlock } from "@blocknote/core";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/shadcn";
import "@blocknote/shadcn/style.css";

// Stored as {"type":"doc","blocks":[...BlockNote blocks]}. Older documents were Tiptap JSON
// ({"type":"doc","content":[...]}); shortcut: those only keep their plain text, as paragraphs.
function toBlocks(content: string): PartialBlock[] | undefined {
  const doc = JSON.parse(content) as { blocks?: PartialBlock[]; content?: unknown[] };
  if (doc.blocks?.length) return doc.blocks;
  const text = (n: unknown): string => {
    const x = n as { text?: string; content?: unknown[] };
    return x.text ?? (x.content ?? []).map(text).join("");
  };
  const paras = (doc.content ?? []).map(text).filter(Boolean);
  return paras.length ? paras.map((t) => ({ type: "paragraph", content: t })) : undefined;
}

export default function BlockEditor({ content, onChange }: { content: string; onChange?: (json: string) => void }) {
  // no onChange = read-only view
  const { resolvedTheme } = useTheme();
  const editor = useCreateBlockNote({ initialContent: toBlocks(content) });
  return (
    <BlockNoteView
      editor={editor}
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      editable={!!onChange}
      onChange={() => onChange?.(JSON.stringify({ type: "doc", blocks: editor.document }))}
      className={onChange ? "min-h-96 max-h-96 rounded-none border-none py-2" : "-mx-3"}
    />
  );
}
