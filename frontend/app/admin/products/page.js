import { ProductList } from "@/features/admin/ProductList";

export const metadata = { title: "Products" };

// Renders only after the browser's sign-in check, so instant-navigation validation cannot apply.
export const instant = false;

export default function Page() {
  return <ProductList />;
}
