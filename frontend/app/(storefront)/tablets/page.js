import { Listing } from "@/features/catalog/Listing";
import { pageMetadata } from "@/lib/seo.mjs";

export const metadata = pageMetadata("Tablets", "/tablets", "Compare tablets by price, memory and storage.");

export default function Page({ searchParams }) {
  return <Listing title="Tablets" intro="Browse tablets." path="/tablets" searchParams={searchParams} fixed={{ category: "tablets" }} />;
}
