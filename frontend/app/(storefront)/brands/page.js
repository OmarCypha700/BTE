import Link from "next/link";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/States";
import { apiGet } from "@/lib/api";
import { pageMetadata } from "@/lib/seo.mjs";

export const metadata = pageMetadata("Brands", "/brands", "Shop phones, laptops and tablets by brand.");

async function BrandList() {
  const { data } = await apiGet("/catalog/brands/");
  if (!data) return <p role="alert">We could not load brands. Please try again.</p>;
  if (data.length === 0) return <p>There are no brands to show yet.</p>;
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {data.map((brand) => (
        <li key={brand.slug}>
          <Link href={`/brands/${brand.slug}`} className="flex min-h-20 items-center justify-center rounded-xl bg-soft p-4 text-center font-semibold hover:bg-blue-50">
            {brand.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Page() {
  return (
    <div className="shell py-8">
      <h1 className="mb-6 text-2xl font-semibold sm:text-3xl">Brands</h1>
      <Suspense fallback={<Skeleton className="h-40 rounded-xl" />}>
        <BrandList />
      </Suspense>
    </div>
  );
}
