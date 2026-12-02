"use client";
import dynamic from "next/dynamic";

const BlockEditor = dynamic(() => import("@/components/block-editor"), { ssr: false, loading: () => <div className="min-h-32" /> });

export function DocViewer({ content }: { content: string }) {
  return <BlockEditor content={content} />;
}
