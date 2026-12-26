import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/States";
import { Listing } from "@/features/catalog/Listing";
import { apiGet } from "@/lib/api";
import { pageMetadata } from "@/lib/seo.mjs";

const getBrands = () => apiGet("/catalog/brands/");

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { data } = await getBrands();
  const name = data?.find((item) => item.slug === slug)?.name ?? "Brand";
  return pageMetadata(name, `/brands/${slug}`, `${name} phones, laptops and tablets.`);
}

async function Brand({ params, searchParams }) {
  const { slug } = await params;
  const { data } = await getBrands();
  const brand = data?.find((item) => item.slug === slug);
  if (data && !brand) notFound();

  return (
    <Listing
      title={brand?.name ?? "Brand"}
      intro={brand?.description}
      path={`/brands/${slug}`}
      searchParams={searchParams}
      fixed={{ brand: slug }}
    />
  );
}

export default function Page({ params, searchParams }) {
  return (
    <Suspense fallback={<Skeleton className="shell mt-6 h-96" />}>
      <Brand params={params} searchParams={searchParams} />
    </Suspense>
  );
}
