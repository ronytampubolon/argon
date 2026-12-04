import { ProjectTabs } from "@/components/project-tabs";
import { api, type Project, type Task } from "@/lib/api";

const tabs = [
  { path: "", label: "Tasks" },
  { path: "/backlog", label: "Backlog" },
  { path: "/docs", label: "Docs" },
  { path: "/members", label: "Members" },
  { path: "/activity", label: "Activity" },
  { path: "/settings", label: "Settings" }
];

export default async function Layout({ children, params }: LayoutProps<"/projects/[id]">) {
  const { id } = await params;
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
      <div className="flex flex-wrap items-center gap-3">
        <ProjectTabs id={id} tabs={tabs} />
      </div>
      {children}
    </div>
  );
}
