import { Suspense } from "react";

import { ProductFormSkeleton } from "@/components/ui/Skeletons";
import { ProductEditor } from "@/features/admin/ProductEditor";

async function Editor({ params }) {
  const { id } = await params;
  // Only an identifier may reach the API path.
  return <ProductEditor id={/^[0-9a-f-]{36}$/i.test(id) ? id : "00000000-0000-0000-0000-000000000000"} />;
}

export const metadata = { title: "Edit product" };

// Renders only after the browser's sign-in check, so instant-navigation validation cannot apply.
export const instant = false;

export default function Page({ params }) {
  return (
    <Suspense fallback={<ProductFormSkeleton />}>
      <Editor params={params} />
    </Suspense>
  );
}
