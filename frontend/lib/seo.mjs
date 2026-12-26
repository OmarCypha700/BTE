// Addresses and structured data for search engines.
// SITE_URL and SITE_INDEXABLE are read when the site is built.

export const siteUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

/** Off until the owner approves real content and launch. */
export const indexable = process.env.SITE_INDEXABLE === "true";

export const noIndex = { index: false, follow: false };

/** Each public page names its own canonical address, so filtered copies are not duplicates. */
export function pageMetadata(title, path, description, extra = {}) {
  // No title means the site's default one; an explicit undefined would erase it.
  return { ...(title && { title }), description, alternates: { canonical: path }, ...extra };
}

const AVAILABILITY = {
  in_stock: "https://schema.org/InStock",
  low_stock: "https://schema.org/LimitedAvailability",
  out_of_stock: "https://schema.org/OutOfStock",
};

const CONDITION = {
  brand_new: "https://schema.org/NewCondition",
  refurbished: "https://schema.org/RefurbishedCondition",
  used: "https://schema.org/UsedCondition",
};

/** Facts the page itself shows, and no ratings or reviews. Null for sample products. */
export function productJsonLd(product, base = siteUrl) {
  if (!product || product.is_sample) return null;
  const url = `${base}/products/${product.slug}`;
  const description = product.short_description || product.description;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    url,
    brand: { "@type": "Brand", name: product.brand.name },
    ...(description && { description }),
    ...(product.images.length && { image: product.images.map((image) => new URL(image.url, base).href) }),
    offers: product.variants.map((variant) => ({
      "@type": "Offer",
      url,
      sku: variant.sku,
      price: variant.price,
      priceCurrency: "GHS",
      availability: AVAILABILITY[variant.availability],
      ...(CONDITION[variant.condition] && { itemCondition: CONDITION[variant.condition] }),
    })),
  };
}

/** Safe to place inside a script tag. */
export const jsonLdText = (data) => JSON.stringify(data).replace(/</g, "\\u003c");
