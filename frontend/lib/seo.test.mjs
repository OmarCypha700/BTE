import { describe, expect, it } from "vitest";

import { jsonLdText, pageMetadata, productJsonLd } from "./seo.mjs";

const product = {
  slug: "a-phone",
  name: "A phone </script>",
  brand: { name: "Acme" },
  is_sample: false,
  short_description: "",
  description: "",
  images: [{ url: "/media/p.webp" }],
  variants: [{ sku: "A-1", price: "1200.50", availability: "out_of_stock", condition: "brand_new" }],
};

describe("productJsonLd", () => {
  it("uses the API's price text and absolute addresses, with no ratings", () => {
    const data = productJsonLd(product, "https://shop.example");

    expect(data.offers[0]).toMatchObject({ price: "1200.50", priceCurrency: "GHS" });
    expect(data.offers[0].availability).toBe("https://schema.org/OutOfStock");
    expect(data.offers[0].itemCondition).toBe("https://schema.org/NewCondition");
    expect(data.image).toEqual(["https://shop.example/media/p.webp"]);
    expect(data).not.toHaveProperty("aggregateRating");
    expect(data).not.toHaveProperty("description");
  });

  it("describes no sample product", () => {
    expect(productJsonLd({ ...product, is_sample: true })).toBeNull();
  });

  it("cannot break out of its script tag", () => {
    expect(jsonLdText(productJsonLd(product))).not.toContain("</script>");
  });

  it("names a canonical address", () => {
    expect(pageMetadata("Shop", "/shop", "All.").alternates.canonical).toBe("/shop");
  });
});
