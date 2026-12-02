import { IconFileText, IconPlus } from "@tabler/icons-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DocMenu } from "@/components/doc-menu";
import { api, type DocSummary } from "@/lib/api";
import { ago } from "@/lib/format";

export default async function Page({ params }: PageProps<"/projects/[id]/docs">) {
  const { id } = await params;
  const docs = await api<DocSummary[]>(`/projects/${id}/documents`);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button asChild size="sm"><Link href={`/projects/${id}/docs/new`}><IconPlus />New document</Link></Button>
      </div>
      {docs.length === 0 && <p className="text-muted-foreground">No documents yet.</p>}
      <ul className="divide-y rounded-lg border">
        {docs.map((d) => (
          <li key={d.id} className="flex items-center gap-4 p-3 hover:bg-muted/50">
            <Link href={`/documents/${d.id}/view`} className="flex min-w-0 flex-1 items-center gap-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted"><IconFileText className="size-5" /></span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate font-medium">{d.title}</span>
                <span className="block truncate text-sm text-muted-foreground">{d.authorName ?? d.authorEmail}</span>
              </span>
              <span className="text-sm text-muted-foreground">{ago(d.updatedAt)}</span>
            </Link>
            <DocMenu id={d.id} title={d.title} projectId={Number(id)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
