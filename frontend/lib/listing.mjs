// Search, filter and sort state lives in the URL so results can be shared.

export const FILTER_KEYS = [
  "q",
  "category",
  "brand",
  "condition",
  "min_price",
  "max_price",
  "ram",
  "storage",
  "in_stock",
];

export const conditions = { brand_new: "Brand new", refurbished: "Refurbished", used: "Used" };

export const sortOptions = [
  ["", "Default"],
  ["newest", "Newest"],
  ["price_asc", "Price: low to high"],
  ["price_desc", "Price: high to low"],
];

/** Keep only known, single, non-empty parameters. */
export function cleanParams(searchParams) {
  const clean = {};
  for (const key of [...FILTER_KEYS, "sort", "page"]) {
    const value = searchParams?.[key];
    const text = (Array.isArray(value) ? value[0] : value)?.trim();
    if (text) clean[key] = text.slice(0, 100);
  }
  return clean;
}

export function toQuery(params) {
  const query = new URLSearchParams(params).toString();
  return query ? `?${query}` : "";
}

/** The same results with one filter removed, back on the first page. */
export function without(params, key) {
  const rest = { ...params };
  delete rest[key];
  delete rest.page;
  return rest;
}
