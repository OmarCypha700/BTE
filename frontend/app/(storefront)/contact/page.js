import { Suspense } from "react";

import { Skeleton } from "@/components/ui/States";
import { ContactDetails } from "@/features/content/ContactDetails";
import { pageMetadata } from "@/lib/seo.mjs";

export const metadata = pageMetadata("Contact", "/contact", "How to reach the store by phone, WhatsApp or email.");

export default function Page() {
  return (
    <div className="shell max-w-3xl py-8">
      <h1 className="mb-6 text-2xl font-semibold sm:text-3xl">Contact us</h1>
      <Suspense fallback={<Skeleton className="h-48 rounded-xl" />}>
        <ContactDetails />
      </Suspense>
    </div>
  );
}
