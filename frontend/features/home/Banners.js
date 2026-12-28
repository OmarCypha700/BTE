import Image from "next/image";

import { ButtonLink } from "@/components/ui/Button";
import { apiGet } from "@/lib/api";

import { BannerCarousel } from "./BannerCarousel";
import { Hero } from "./Hero";

const getBanners = () => apiGet("/storefront/banners/");

function Banner({ banner, lead = false, slide = false }) {
  const Heading = lead ? "h1" : "h2";
  return (
    <div className={`grid h-full content-center items-center gap-4 overflow-hidden rounded-2xl bg-linear-to-br from-soft to-[#e8edf5] px-6 py-8 sm:px-10 lg:px-16 ${banner.image_url ? "md:grid-cols-[2fr_3fr]" : ""}`}>
      <div className="min-w-0">
        <Heading className={`font-display leading-tight break-words ${slide ? "text-3xl sm:text-4xl lg:text-5xl" : "text-4xl sm:text-5xl lg:text-6xl"}`}>{banner.headline}</Heading>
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

/** No banner: the standard hero. One: that banner. Several: a carousel, in staff order. */
export async function HomeHero() {
  const { data } = await getBanners();
  if (!data?.length) return <Hero />;
  if (data.length === 1) {
    return (
      <section aria-label="Promotion" className="shell pt-3">
        <Banner banner={data[0]} lead />
      </section>
    );
  }
  return (
    <BannerCarousel>
      {data.map((banner, number) => (
        <Banner key={banner.id} banner={banner} lead={number === 0} slide />
      ))}
    </BannerCarousel>
  );
}
