"use client";
import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

const options = [
  ["system", "System"],
  ["light", "Light"],
  ["dark", "Dark"],
] as const;

export function ThemeSelect() {
  const { theme, setTheme } = useTheme();
  // false on the server/hydration, true after: the saved theme is unknown on the server
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  return (
    <div className="flex gap-2">
      {options.map(([value, label]) => (
        <Button key={value} variant={mounted && theme === value ? "default" : "outline"} size="sm" onClick={() => setTheme(value)}>
          {label}
        </Button>
      ))}
    </div>
  );
}
