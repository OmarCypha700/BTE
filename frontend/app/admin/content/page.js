import { Content } from "@/features/admin/Content";

export const metadata = { title: "Content" };

// Renders only after the browser's sign-in check, so instant-navigation validation cannot apply.
export const instant = false;

export default function Page() {
  return <Content />;
}
