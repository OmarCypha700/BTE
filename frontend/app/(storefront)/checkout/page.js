import { CheckoutView } from "@/features/cart/CheckoutView";

export const metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default function Page() {
  return <CheckoutView />;
}
