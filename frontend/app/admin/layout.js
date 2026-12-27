import { Suspense } from "react";

import { AdminSkeleton } from "@/components/ui/Skeletons";
import { AdminShell } from "@/features/admin/AdminShell";
import { getStoreName } from "@/lib/settings";

export async function generateMetadata() {
  const name = await getStoreName();
  const admin = name ? `${name} admin` : "Store admin";
  return { title: { default: admin, template: `%s | ${admin}` }, robots: { index: false, follow: false } };
}

export default function AdminLayout({ children }) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
