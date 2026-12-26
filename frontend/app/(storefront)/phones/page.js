import { Listing } from "@/features/catalog/Listing";
import { pageMetadata } from "@/lib/seo.mjs";

export const metadata = pageMetadata("Phones", "/phones", "Compare phones by price, memory and storage.");

export default function Page({ searchParams }) {
  return <Listing title="Phones" intro="Browse phones." path="/phones" searchParams={searchParams} fixed={{ category: "phones" }} />;
}
