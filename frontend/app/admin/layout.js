import { Suspense } from "react";

import { AdminShell } from "@/features/admin/AdminShell";

export const metadata = { title: "Store admin", robots: { index: false, follow: false } };

export default function AdminLayout({ children }) {
  return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
