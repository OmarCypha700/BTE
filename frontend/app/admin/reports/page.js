import { Reports } from "@/features/admin/Reports";

export const metadata = { title: "Reports" };

// Renders only after the browser's sign-in check, so instant-navigation validation cannot apply.
export const instant = false;

export default function Page() {
  return <Reports />;
}
