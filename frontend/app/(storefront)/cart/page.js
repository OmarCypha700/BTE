import { CartView } from "@/features/cart/CartView";

export const metadata = { title: "Cart", robots: { index: false, follow: false } };

export default function Page() {
  return <CartView />;
}
