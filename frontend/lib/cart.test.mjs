import { describe, expect, it } from "vitest";

import { addItem, countItems, parseCart, removeItem } from "./cart.mjs";

const id = "0ca49a2d-ba66-4682-ac04-f3e3b12def45";

describe("browser cart", () => {
  it("ignores tampered storage and never keeps prices", () => {
    const stored = JSON.stringify([
      { variant_id: id, quantity: 99, price: "1.00" },
      { variant_id: id, quantity: 1 },
      { variant_id: "nope", quantity: 1 },
      null,
    ]);

    expect(parseCart(stored)).toEqual([{ variant_id: id, quantity: 5 }]);
    expect(parseCart("{oops")).toEqual([]);
    expect(parseCart(null)).toEqual([]);
  });

  it("adds up to the limit and removes", () => {
    let items = [];
    for (let i = 0; i < 7; i += 1) items = addItem(items, id);

    expect(countItems(items)).toBe(5);
    expect(removeItem(items, id)).toEqual([]);
  });
});
