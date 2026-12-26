// The browser cart holds variant IDs and quantities only. Prices, names and
// stock always come from the server.

export const MAX_QUANTITY = 5;
export const MAX_LINES = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const clamp = (quantity) => Math.min(Math.max(Math.trunc(quantity), 1), MAX_QUANTITY);

/** Read stored text, dropping anything that is not a well-formed line. */
export function parseCart(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const seen = new Set();
  return data
    .filter((line) => {
      const valid = UUID.test(line?.variant_id) && Number.isFinite(line.quantity) && line.quantity >= 1;
      if (!valid || seen.has(line.variant_id)) return false;
      seen.add(line.variant_id);
      return true;
    })
    .slice(0, MAX_LINES)
    .map((line) => ({ variant_id: line.variant_id, quantity: clamp(line.quantity) }));
}

export function setQuantity(items, variantId, quantity) {
  return items.map((line) => (line.variant_id === variantId ? { ...line, quantity: clamp(quantity) } : line));
}

export function addItem(items, variantId) {
  const existing = items.find((line) => line.variant_id === variantId);
  if (existing) return setQuantity(items, variantId, existing.quantity + 1);
  return items.length < MAX_LINES ? [...items, { variant_id: variantId, quantity: 1 }] : items;
}

export const removeItem = (items, variantId) => items.filter((line) => line.variant_id !== variantId);

export const countItems = (items) => items.reduce((total, line) => total + line.quantity, 0);
