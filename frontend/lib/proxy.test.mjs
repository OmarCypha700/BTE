import { describe, expect, it } from "vitest";

import { apiRewrites } from "./proxy.mjs";

describe("apiRewrites", () => {
  const rules = apiRewrites("http://backend:8000/");

  it("keeps the trailing slash Django expects, matching it first", () => {
    expect(rules[0]).toEqual({
      source: "/api/:path*/",
      destination: "http://backend:8000/api/:path*/",
    });
  });

  it("only forwards backend prefixes", () => {
    const prefixes = new Set(rules.map((rule) => rule.source.split("/")[1]));

    expect([...prefixes]).toEqual(["api", "django-admin", "django-static", "media"]);
  });
});
