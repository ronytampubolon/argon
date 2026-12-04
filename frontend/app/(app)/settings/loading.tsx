import { Skeleton } from "@/components/ui/skeleton";

// Under the settings tabs: the tabs stay, only the card below waits for its data.
export default function Loading() {
  return <Skeleton aria-busy="true" aria-label="Loading" className="h-80 w-full" />;
}
