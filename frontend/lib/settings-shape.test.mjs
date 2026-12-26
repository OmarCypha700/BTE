import { describe, expect, it } from "vitest";

import { normaliseSettings, whatsappUrl } from "./settings-shape.mjs";

describe("normaliseSettings", () => {
  it("returns blank values when there is no data", () => {
    const settings = normaliseSettings(null);

    expect(settings.store_name).toBe("");
    expect(settings.social_links).toEqual([]);
    expect(settings.approved_claims).toEqual([]);
  });

  it("drops social links that are not web addresses", () => {
    const settings = normaliseSettings({
      social_links: [
        { label: "Bad", url: "javascript:alert(1)" },
        { label: "Good", url: "https://example.com" },
      ],
    });

    expect(settings.social_links.map((link) => link.label)).toEqual(["Good"]);
  });
});

describe("whatsappUrl", () => {
  it("converts a local Ghana number to international format", () => {
    expect(whatsappUrl("020 000 0000")).toBe("https://wa.me/233200000000");
    expect(whatsappUrl("+233 20 000 0000")).toBe("https://wa.me/233200000000");
  });

  it("returns nothing for a blank or short value", () => {
    expect(whatsappUrl("")).toBe("");
    expect(whatsappUrl("12345")).toBe("");
  });
});
