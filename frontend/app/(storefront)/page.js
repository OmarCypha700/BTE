import { Suspense } from "react";

import { CategoriesSkeleton, HeroSkeleton, ProductRowSkeleton } from "@/components/ui/Skeletons";
import { LeadBanner, MoreBanners } from "@/features/home/Banners";
import { Categories, ProductSections } from "@/features/home/Catalogue";
import { TrustStrip } from "@/features/home/TrustStrip";
import { pageMetadata } from "@/lib/seo.mjs";
import { showPending } from "@/lib/settings";

export const metadata = pageMetadata(undefined, "/", "Shop phones, laptops and tablets in Ghana.");

export default function Home() {
  return (
    <>
      <Suspense fallback={<HeroSkeleton />}>
        <LeadBanner />
      </Suspense>
      {/* No reserved space in production: the strip is absent until a claim is approved. */}
      <Suspense fallback={showPending ? <div aria-hidden="true" className="shell mt-3 h-10" /> : null}>
        <TrustStrip />
      </Suspense>
      <Suspense fallback={<CategoriesSkeleton />}>
        <Categories />
      </Suspense>
      <Suspense fallback={<ProductRowSkeleton />}>
        <ProductSections />
      </Suspense>
      <Suspense fallback={null}>
        <MoreBanners />
      </Suspense>
    </>
  );
}
