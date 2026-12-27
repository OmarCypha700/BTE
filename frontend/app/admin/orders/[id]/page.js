import { Suspense } from "react";

import { OrderDetailSkeleton } from "@/components/ui/Skeletons";
import { OrderDetail } from "@/features/admin/OrderDetail";

export const metadata = { title: "Order" };

// Renders only after the browser's sign-in check, so instant-navigation validation cannot apply.
export const instant = false;

async function Detail({ params }) {
  const { id } = await params;
  // Only an identifier may reach the API path.
  return <OrderDetail id={/^[0-9a-f-]{36}$/i.test(id) ? id : "00000000-0000-0000-0000-000000000000"} />;
}

export default function Page({ params }) {
  return (
    <Suspense fallback={<OrderDetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  );
}
