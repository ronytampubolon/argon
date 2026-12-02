import { ThemeSelect } from "@/components/theme-select";

export default function Page() {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">Theme</h2>
      <ThemeSelect />
    </section>
  );
}
