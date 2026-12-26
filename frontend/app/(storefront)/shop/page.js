import { Listing } from "@/features/catalog/Listing";
import { pageMetadata } from "@/lib/seo.mjs";

export const metadata = pageMetadata("Shop", "/shop", "Browse all phones, laptops and tablets.");

export default function Page({ searchParams }) {
  return <Listing title="Shop" intro="All phones, laptops and tablets." path="/shop" searchParams={searchParams} />;
}
