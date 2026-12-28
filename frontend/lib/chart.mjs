// Axis arithmetic for the sales chart. These numbers only place marks on screen.

/** The next round number at or above the largest value: 1, 2 or 5 times a power of ten. */
export function axisMax(value) {
  if (!(value > 0)) return 100;
  const unit = 10 ** Math.floor(Math.log10(value));
  return unit * [1, 2, 5, 10].find((step) => step * unit >= value);
}

export function axisLabel(value) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}
