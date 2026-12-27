import { Inventory } from "@/features/admin/Inventory";

export const metadata = { title: "Inventory" };

// Renders only after the browser's sign-in check, so instant-navigation validation cannot apply.
export const instant = false;

export default function Page() {
  return <Inventory />;
}
