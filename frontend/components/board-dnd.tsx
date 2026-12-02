"use client";
import { useState, useTransition } from "react";
import { moveTask } from "@/lib/actions";
import type { Status } from "@/lib/api"; // type-only: lib/api is server-only

// Native HTML5 drag-and-drop: no dependency. It doesn't work with touch or keyboard,
// so the cards keep their ← / → buttons as the accessible way to change status.
// The server decides the final order (taskRepo.move), we only say "before which card".

const MIME = "application/x-argon-task";

export function DraggableCard({ id, status, children }: { id: number; status: Status; children: React.ReactNode }) {
  return (
    <div
      draggable
      data-task-id={id}
      onDragStart={(e) => {
        e.dataTransfer.setData(MIME, JSON.stringify({ id, status }));
        e.dataTransfer.effectAllowed = "move";
      }}
      className="flex cursor-grab flex-col gap-2 group rounded-lg bg-card p-3 text-sm shadow-xs ring-1 ring-foreground/10 active:cursor-grabbing"
    >
      {children}
    </div>
  );
}

// First card whose vertical midpoint is below the pointer = the card we'd be dropped before.
function dropTarget(column: HTMLElement, clientY: number) {
  const cards = [...column.querySelectorAll<HTMLElement>("[data-task-id]")];
  const next = cards.find((c) => clientY < c.getBoundingClientRect().top + c.offsetHeight / 2);
  const last = cards.at(-1);
  return {
    beforeId: next ? Number(next.dataset.taskId) : null,
    line: next ? next.offsetTop - 5 : last ? last.offsetTop + last.offsetHeight + 3 : null,
  };
}

export function DropColumn({ status, children }: { status: Status; children: React.ReactNode }) {
  const [over, setOver] = useState(false);
  const [line, setLine] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const reset = () => {
    setOver(false);
    setLine(null);
  };
  return (
    <section
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(MIME)) return;
        e.preventDefault(); // allows the drop
        setOver(true);
        setLine(dropTarget(e.currentTarget, e.clientY).line);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) reset();
      }}
      onDrop={(e) => {
        const raw = e.dataTransfer.getData(MIME);
        const { beforeId } = dropTarget(e.currentTarget, e.clientY);
        reset();
        if (!raw) return;
        e.preventDefault();
        const { id } = JSON.parse(raw) as { id: number; status: Status };
        if (beforeId !== id) start(() => moveTask(id, status, beforeId));
      }}
      aria-busy={pending}
      className={`relative flex flex-col gap-2 min-h-[calc(100svh-14rem)] md:max-h-[calc(100svh-14rem)] md:overflow-y-auto rounded-xl bg-muted/50 p-2 transition-opacity ${over ? "ring-2 ring-primary/40" : ""} ${pending ? "opacity-60" : ""}`}
    >
      {children}
      {line !== null && <div aria-hidden className="pointer-events-none absolute inset-x-2 h-0.5 rounded bg-primary" style={{ top: line }} />}
    </section>
  );
}
