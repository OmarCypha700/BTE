import { Suspense } from "react";

import { OrderSkeleton } from "@/components/ui/Skeletons";
import { OrderView } from "@/features/cart/OrderView";

export const metadata = { title: "Your order", referrer: "no-referrer", robots: { index: false, follow: false } };

async function Order({ params }) {
  const { reference } = await params;
  return <OrderView key={reference} reference={reference} />;
}

export default function Page({ params }) {
  return (
    <Suspense fallback={<OrderSkeleton />}>
      <Order params={params} />
    </Suspense>
  );
}
