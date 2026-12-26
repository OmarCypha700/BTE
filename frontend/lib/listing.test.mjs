import { describe, expect, it } from "vitest";

import { cleanParams, toQuery, without } from "./listing.mjs";

describe("listing parameters", () => {
  it("drops blanks, unknown keys and repeated values", () => {
    expect(cleanParams({ q: " a ", min_price: "", admin: "1", brand: ["x", "y"] })).toEqual({
      q: "a",
      brand: "x",
    });
  });

  it("removes one filter and returns to the first page", () => {
    const params = { brand: "x", condition: "used", page: "3" };

    expect(toQuery(without(params, "brand"))).toBe("?condition=used");
  });
});
