"use client";
import { IconDots, IconEye, IconPencil, IconTrash } from "@tabler/icons-react";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { deleteDoc } from "@/lib/actions";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function DocMenu({ id, title, projectId }: { id: number; title: string; projectId: number }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Document options"><IconDots /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild><Link href={`/documents/${id}/view`}><IconEye />View</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href={`/documents/${id}`}><IconPencil />Edit</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => setConfirm(true)}><IconTrash />Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`Delete “${title}”?`} description="The document will be permanently deleted." action={() => deleteDoc(id, projectId)} />
    </>
  );
}
