import { DocEditor } from "@/components/doc-editor";
import { createDoc } from "@/lib/actions";

export default async function Page({ params }: PageProps<"/projects/[id]/docs/new">) {
  const { id } = await params;
  return <DocEditor action={createDoc.bind(null, Number(id))} submit="Create document" />;
}
