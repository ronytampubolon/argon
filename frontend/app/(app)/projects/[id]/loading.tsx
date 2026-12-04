import { Skeleton } from "@/components/ui/skeleton";

// Under the project tabs: the tabs stay, only the tab content waits for its data.
export default function Loading() {
  return <Skeleton aria-busy="true" aria-label="Loading" className="h-80 w-full" />;
}
