import { Taxonomy } from "@/features/admin/Taxonomy";

export const metadata = { title: "Categories and brands" };

// Renders only after the browser's sign-in check, so instant-navigation validation cannot apply.
export const instant = false;

export default function Page() {
  return <Taxonomy />;
}
