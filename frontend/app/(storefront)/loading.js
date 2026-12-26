import { Skeleton } from "@/components/ui/States";

export default function Loading() {
  return (
    <div className="shell py-10" role="status">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}
