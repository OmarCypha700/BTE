import { describe, expect, it } from "vitest";

import { formatSpecs, parseSpecs } from "./specs.mjs";

describe("specification lines", () => {
  it("round-trips through the text form", () => {
    const value = { Display: { Size: "6 in", Type: "OLED | 120Hz" }, Battery: { Capacity: "5000mAh" } };

    expect(parseSpecs(formatSpecs(value))).toEqual(value);
  });

  it("names the line that is incomplete", () => {
    expect(() => parseSpecs("Display | Size | 6 in\nBroken")).toThrow("line 2");
  });
});
