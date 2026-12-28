import { describe, expect, it } from "vitest";

import { rowsToSpecs, specsToRows } from "./specs.mjs";

const row = (group, label, value) => ({ group, label, value });

describe("specification rows", () => {
  it("round-trips the stored form", () => {
    const value = { Display: { Size: "6 in", Type: "OLED | 120Hz" }, Battery: { Capacity: "5000mAh" } };

    expect(rowsToSpecs(specsToRows(value))).toEqual(value);
  });

  it("skips blank rows, including one holding only a group", () => {
    expect(rowsToSpecs([row("Display", " Size ", "6 in"), row("Display", "", ""), row("", "", "")])).toEqual({
      Display: { Size: "6 in" },
    });
  });

  it("names the row that is incomplete", () => {
    expect(() => rowsToSpecs([row("Display", "Size", "6 in"), row("", "Type", "OLED")])).toThrow("Specification 2");
  });

  it("refuses a repeated label instead of overwriting it", () => {
    expect(() => rowsToSpecs([row("Display", "Size", "6 in"), row("Display", "Size", "7 in")])).toThrow("repeats");
  });
});
