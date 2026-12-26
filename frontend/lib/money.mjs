// Prices arrive from the API as decimal strings. They are formatted as text,
// never converted to floating-point numbers.

const DECIMAL = /^(\d+)(?:\.(\d{1,2}))?$/;

export function formatGHS(amount) {
  const match = typeof amount === "string" ? DECIMAL.exec(amount) : null;
  if (!match) throw new TypeError(`Not a decimal price string: ${amount}`);

  const [, whole, fraction = ""] = match;
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ",");
  return `GH₵\u00a0${grouped}.${fraction.padEnd(2, "0")}`;
}
