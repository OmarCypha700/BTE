import Image from "next/image";

import { ButtonLink } from "@/components/ui/Button";
import { apiGet } from "@/lib/api";

import { Hero } from "./Hero";

const getBanners = () => apiGet("/storefront/banners/");

function Banner({ banner, as: Heading, lead = false }) {
  return (
    <div className={`grid items-center gap-4 overflow-hidden rounded-2xl bg-linear-to-br from-soft to-[#e8edf5] px-6 py-8 sm:px-10 lg:px-16 ${banner.image_url ? "md:grid-cols-[2fr_3fr]" : ""}`}>
      <div className="min-w-0">
        <Heading className={`font-display leading-tight break-words ${lead ? "text-4xl sm:text-5xl lg:text-6xl" : "text-3xl"}`}>{banner.headline}</Heading>
        {banner.copy && <p className="mt-4 max-w-sm break-words text-muted">{banner.copy}</p>}
        {banner.cta_path && (
          <ButtonLink href={banner.cta_path} className="mt-6 uppercase">
            {banner.cta_label}
          </ButtonLink>
        )}
      </div>
      {banner.image_url && (
        <div className="relative aspect-[16/9] w-full">
          <Image src={banner.image_url} alt={banner.image_alt} fill unoptimized preload={lead} className="object-contain" />
        </div>
      )}
    </div>
  );
}

/** The first live banner leads the page; with none, the standard hero does. */
export async function LeadBanner() {
  const { data } = await getBanners();
  if (!data?.length) return <Hero />;
  return (
    <section aria-label="Promotion" className="shell pt-3">
      <Banner banner={data[0]} as="h1" lead />
    </section>
  );
}

export async function MoreBanners() {
  const { data } = await getBanners();
  return (data ?? []).slice(1).map((banner) => (
    <section key={banner.id} aria-label={banner.headline} className="shell mt-10">
      <Banner banner={banner} as="h2" />
    </section>
  ));
}
