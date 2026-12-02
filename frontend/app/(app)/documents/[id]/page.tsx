import { DocEditor } from "@/components/doc-editor";
import { updateDoc } from "@/lib/actions";
import { api, type Doc } from "@/lib/api";

export default async function Page({ params }: PageProps<"/documents/[id]">) {
  const { id } = await params;
  const doc = await api<Doc>(`/documents/${id}`);
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
      <DocEditor action={updateDoc.bind(null, doc.id)} title={doc.title} content={doc.content} submit="Save" saved="Document saved" />
    </div>
  );
}
