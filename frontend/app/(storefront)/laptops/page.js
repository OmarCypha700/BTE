import { Listing } from "@/features/catalog/Listing";
import { pageMetadata } from "@/lib/seo.mjs";

export const metadata = pageMetadata("Laptops", "/laptops", "Compare laptops by price, memory and storage.");

export default function Page({ searchParams }) {
  return <Listing title="Laptops" intro="Browse laptops." path="/laptops" searchParams={searchParams} fixed={{ category: "laptops" }} />;
}
