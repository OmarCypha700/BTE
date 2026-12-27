import { Suspense } from "react";

import { TableSkeleton } from "@/components/ui/Skeletons";
import { OrderList } from "@/features/admin/OrderList";

export const metadata = { title: "Orders" };

// Renders only after the browser's sign-in check, so instant-navigation validation cannot apply.
export const instant = false;

async function Orders({ searchParams }) {
  const attention = Boolean((await searchParams).attention);
  return <OrderList key={String(attention)} attention={attention} />;
}

export default function Page({ searchParams }) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Orders searchParams={searchParams} />
    </Suspense>
  );
}
