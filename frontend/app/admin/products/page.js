import { ProductList } from "@/features/admin/ProductList";

// Renders only after the browser's sign-in check, so instant-navigation validation cannot apply.
export const instant = false;

export default function Page() {
  return <ProductList />;
}
