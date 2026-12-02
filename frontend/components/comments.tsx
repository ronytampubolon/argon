import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { addComment } from "@/lib/actions";
import { ago } from "@/lib/format";
import type { Comment } from "@/lib/api";

export function Comments({ taskId, items }: { taskId: number; items: Comment[] }) {
  return (
    <div className="flex flex-col gap-4">
      {items.map((c) => (
        <div key={c.id} className="flex flex-col gap-1 text-sm">
          <div className="text-muted-foreground"><span className="font-medium text-foreground">{c.userName ?? c.userEmail}</span> · {ago(c.createdAt)}</div>
          <p className="whitespace-pre-wrap">{c.body}</p>
        </div>
      ))}
      <form action={addComment.bind(null, taskId)} className="flex flex-col gap-2">
        <Textarea name="body" placeholder="Leave a comment…" required maxLength={5000} className="rounded-xl" />
        <Button type="submit" className="self-end">Comment</Button>
      </form>
    </div>
  );
}
