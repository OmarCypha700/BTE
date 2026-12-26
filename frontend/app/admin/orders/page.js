import { Suspense } from "react";

import { OrderList } from "@/features/admin/OrderList";

// Renders only after the browser's sign-in check, so instant-navigation validation cannot apply.
export const instant = false;

async function Orders({ searchParams }) {
  const attention = Boolean((await searchParams).attention);
  return <OrderList key={String(attention)} attention={attention} />;
}

export default function Page({ searchParams }) {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Orders searchParams={searchParams} />
    </Suspense>
  );
}
