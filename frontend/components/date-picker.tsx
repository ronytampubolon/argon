"use client";
import { useState } from "react";
import { IconCalendar, IconX } from "@tabler/icons-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// Dates travel as YYYY-MM-DD (what the API stores); built from local parts so no timezone shift.
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromIso = (s: string) => new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));

const pill = "flex h-9 items-center gap-2 rounded-lg border bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30";

export function DatePicker({ name, label, defaultValue, form, plain, onChange }: { name: string; label: string; defaultValue?: string | null; form?: string; plain?: boolean; onChange?: (iso: string) => void }) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <input type="hidden" name={name} value={value} form={form} />
      <div className="relative">
        <PopoverTrigger asChild>
          <button type="button" aria-label={label} className={`${pill} w-full ${plain ? "border-0 px-2 hover:bg-muted" : ""} ${value ? "pr-8" : "text-muted-foreground"}`}>
            
            {!plain && <IconCalendar className="size-4 shrink-0" />}
            <span className="truncate">{value ? fromIso(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : label}</span>
          </button>
        </PopoverTrigger>
        {value && (
          <button type="button" aria-label={`Clear ${label}`} onClick={() => { setValue(""); onChange?.(""); }} className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground">
            <IconX className="size-3.5" />
          </button>
        )}
      </div>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={value ? fromIso(value) : undefined}
          defaultMonth={value ? fromIso(value) : undefined}
          onSelect={(d) => {
            setValue(d ? toIso(d) : "");
            onChange?.(d ? toIso(d) : "");
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
