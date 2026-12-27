import { ProductEditor } from "@/features/admin/ProductEditor";

export const metadata = { title: "New product" };

// Renders only after the browser's sign-in check, so instant-navigation validation cannot apply.
export const instant = false;

export default function Page() {
  return <ProductEditor />;
}
