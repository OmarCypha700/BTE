import { describe, expect, it } from "vitest";

import { axisLabel, axisMax } from "./chart.mjs";

describe("chart axis", () => {
  it("rounds up to 1, 2 or 5 times a power of ten", () => {
    expect([axisMax(225.2), axisMax(1000), axisMax(6400), axisMax(0.4)]).toEqual([500, 1000, 10000, 0.5]);
  });

  it("keeps an empty chart drawable", () => {
    expect(axisMax(0)).toBe(100);
  });

  it("shortens large labels", () => {
    expect([axisLabel(500), axisLabel(12500)]).toEqual(["500", "12.5K"]);
  });
});
