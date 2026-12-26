import { Listing } from "@/features/catalog/Listing";
import { pageMetadata } from "@/lib/seo.mjs";

export const metadata = pageMetadata("Deals", "/deals", "Phones, laptops and tablets with a reduced price.");

export default function Page({ searchParams }) {
  return <Listing title="Deals" intro="Products with a reduced price." path="/deals" searchParams={searchParams} fixed={{ deals: "1" }} />;
}
