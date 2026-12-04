import { CommentBox } from "@/components/comment-box";
import { addComment } from "@/lib/actions";
import { ago } from "@/lib/format";
import type { Comment, Member } from "@/lib/api";

export function Comments({ taskId, items, members }: { taskId: number; items: Comment[]; members: Member[] }) {
  return (
    <div className="flex flex-col gap-4">
      {items.map((c) => (
        <div key={c.id} className="flex flex-col gap-1 text-sm">
          <div className="text-muted-foreground"><span className="font-medium text-foreground">{c.userName ?? c.userEmail}</span> · {ago(c.createdAt)}</div>
          <p className="whitespace-pre-wrap">{c.body}</p>
        </div>
      ))}
      <CommentBox action={addComment.bind(null, taskId)} members={members} />
    </div>
  );
}
