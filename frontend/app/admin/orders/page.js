import { Suspense } from "react";

import { TableSkeleton } from "@/components/ui/Skeletons";
import { OrderList } from "@/features/admin/OrderList";

export const metadata = { title: "Orders" };

// Renders only after the browser's sign-in check, so instant-navigation validation cannot apply.
export const instant = false;

async function Orders({ searchParams }) {
  const query = await searchParams;
  const attention = Boolean(query.attention);
  const status = typeof query.status === "string" ? query.status : "";
  const payment = typeof query.payment === "string" ? query.payment : "";
  return <OrderList key={`${attention}-${status}-${payment}`} attention={attention} status={status} payment={payment} />;
}

export default function Page({ searchParams }) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Orders searchParams={searchParams} />
    </Suspense>
  );
}
