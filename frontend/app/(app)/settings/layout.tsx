import { IconBuilding, IconKey, IconPalette, IconUserCircle } from "@tabler/icons-react";
import Link from "next/link";

const tabs = [
  ["/settings/profile", "Profile", IconUserCircle],
  ["/settings/workspace", "Workspace", IconBuilding],
  ["/settings/preferences", "Preferences", IconPalette],
  ["/settings/tokens", "MCP", IconKey],
] as const;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
      <h1 className="text-xl font-semibold">Settings</h1>
      <nav className="flex gap-4 border-b text-sm">
        {tabs.map(([href, label, Icon]) => (
          <Link key={href} href={href} className="-mb-px flex items-center gap-1.5 border-b-2 border-transparent px-1 py-2 hover:border-primary"><Icon />{label}</Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
