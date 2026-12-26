import { connection } from "next/server";

import { apiGet } from "@/lib/api";
import { indexable, siteUrl } from "@/lib/seo.mjs";

const FIXED = ["/", "/shop", "/phones", "/laptops", "/tablets", "/brands", "/contact", "/support"];

export default async function sitemap() {
  await connection();
  if (!indexable) return [];
  const [catalogue, pages] = await Promise.all([apiGet("/catalog/sitemap/"), apiGet("/storefront/pages/")]);
  // Failing is better than telling a search engine the pages are gone.
  if (!catalogue.data || !pages.data) throw new Error("The sitemap could not be built.");
  const entry = (path, updated) => ({ url: `${siteUrl}${path}`, ...(updated && { lastModified: updated }) });
  return [
    ...FIXED.map((path) => entry(path)),
    ...pages.data.map((page) => entry(`/${page.slug}`, page.updated_at)),
    ...catalogue.data.brands.map((slug) => entry(`/brands/${slug}`)),
    ...catalogue.data.products.map((product) => entry(`/products/${product.slug}`, product.updated_at)),
  ];
}
