"use client";
import { useTransition } from "react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { setMemberRole } from "@/lib/actions";

export function RoleSelect({ userId, role }: { userId: number; role: string }) {
  const [pending, start] = useTransition();
  return (
    <Select
      defaultValue={role}
      disabled={pending}
      onValueChange={(v) => start(async () => {
        await setMemberRole(userId, v);
        toast.success("Role updated");
      })}
    >
      <SelectTrigger aria-label="Role" className="h-9 w-32 rounded-lg bg-transparent"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="member">Member</SelectItem>
        <SelectItem value="admin">Admin</SelectItem>
      </SelectContent>
    </Select>
  );
}
