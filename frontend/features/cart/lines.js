import { formatGHS } from "@/lib/money.mjs";

export function problemText(line) {
  if (line.problem === "unavailable") return "This item is no longer available. Remove it to continue.";
  if (line.available === 0) return "Out of stock. Remove it to continue.";
  if (line.problem) return `Only ${line.available} can be ordered. Lower the quantity to continue.`;
  return "";
}

export function Totals({ subtotal, fee, total, pending = "Chosen at checkout" }) {
  return (
    <dl className="space-y-2 text-sm tabular-nums">
      <div className="flex justify-between gap-4">
        <dt>Subtotal</dt>
        <dd>{formatGHS(subtotal)}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt>Delivery</dt>
        <dd>{fee === null ? pending : formatGHS(fee)}</dd>
      </div>
      {total !== null && (
        <div className="flex justify-between gap-4 border-t border-line pt-2 text-base font-bold">
          <dt>Total</dt>
          <dd>{formatGHS(total)}</dd>
        </div>
      )}
    </dl>
  );
}
