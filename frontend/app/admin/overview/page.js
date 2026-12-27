import { Overview } from "@/features/admin/Overview";

export const metadata = { title: "Overview" };

// Renders only after the browser's sign-in check, so instant-navigation validation cannot apply.
export const instant = false;

export default function Page() {
  return <Overview />;
}
