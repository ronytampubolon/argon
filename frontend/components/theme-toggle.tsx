"use client";
import { IconMoon, IconSun } from "@tabler/icons-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

// Light/dark pill; the active state waits for mount because the server doesn't know the theme.
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  return (
    <span className="flex rounded-full border p-0.5">
      {([["light", IconSun], ["dark", IconMoon]] as const).map(([t, Icon]) => (
        <button key={t} type="button" aria-label={`${t} theme`} aria-pressed={mounted && resolvedTheme === t} onClick={() => setTheme(t)} className={`rounded-full p-1.5 ${mounted && resolvedTheme === t ? "bg-muted" : "text-muted-foreground"}`}><Icon size={16} /></button>
      ))}
    </span>
  );
}
