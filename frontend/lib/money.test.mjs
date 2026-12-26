import { describe, expect, it } from "vitest";

import { formatGHS } from "./money.mjs";

describe("formatGHS", () => {
  it.each([
    ["0", "GH₵\u00a00.00"],
    ["5.5", "GH₵\u00a05.50"],
    ["1234.05", "GH₵\u00a01,234.05"],
    ["12345678901234.99", "GH₵\u00a012,345,678,901,234.99"],
  ])("formats %s without losing precision", (input, expected) => {
    expect(formatGHS(input)).toBe(expected);
  });

  it.each([1234.5, "1,200", "-1", "1.999", "", undefined])("rejects %s", (input) => {
    expect(() => formatGHS(input)).toThrow(TypeError);
  });
});
