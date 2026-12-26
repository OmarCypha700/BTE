import { Suspense } from "react";

import { Skeleton } from "@/components/ui/States";
import { LeadBanner, MoreBanners } from "@/features/home/Banners";
import { Categories, ProductSections } from "@/features/home/Catalogue";
import { TrustStrip } from "@/features/home/TrustStrip";
import { pageMetadata } from "@/lib/seo.mjs";
import { showPending } from "@/lib/settings";

export const metadata = pageMetadata(undefined, "/", "Shop phones, laptops and tablets in Ghana.");

export default function Home() {
  return (
    <>
      <Suspense fallback={<Skeleton className="shell mt-3 h-80 rounded-2xl" />}>
        <LeadBanner />
      </Suspense>
      {/* No reserved space in production: the strip is absent until a claim is approved. */}
      <Suspense fallback={showPending ? <Skeleton className="shell mt-3 h-10" /> : null}>
        <TrustStrip />
      </Suspense>
      <Suspense fallback={<Skeleton className="shell mt-6 h-64 rounded-xl" />}>
        <Categories />
      </Suspense>
      <Suspense fallback={<Skeleton className="shell mt-10 h-72 rounded-xl" />}>
        <ProductSections />
      </Suspense>
      <Suspense fallback={null}>
        <MoreBanners />
      </Suspense>
    </>
  );
}
