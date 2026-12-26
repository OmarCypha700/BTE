import { Listing } from "@/features/catalog/Listing";

export const metadata = { title: "Search", robots: { index: false, follow: false } };

export default function Page({ searchParams }) {
  return <Listing title="Search" intro="Search by product name, model, brand or SKU." path="/search" searchParams={searchParams} />;
}
