import { IconPencil } from "@tabler/icons-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DocViewer } from "@/components/doc-viewer";
import { api, type Doc } from "@/lib/api";
import { ago } from "@/lib/format";

export default async function Page({ params }: PageProps<"/documents/[id]/view">) {
  const { id } = await params;
  const doc = await api<Doc>(`/documents/${id}`);
  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{doc.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{doc.authorName ?? doc.authorEmail} · Updated {ago(doc.updatedAt)}</p>
        </div>
        <Button asChild size="sm" variant="outline"><Link href={`/documents/${id}`}><IconPencil />Edit</Link></Button>
      </header>
      <DocViewer content={doc.content} />
    </article>
  );
}
