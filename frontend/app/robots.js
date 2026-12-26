import { indexable, siteUrl } from "@/lib/seo.mjs";

export default function robots() {
  if (!indexable) return { rules: { userAgent: "*", disallow: "/" } };
  // Account, cart, checkout and order pages are left crawlable so their noindex is seen.
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
