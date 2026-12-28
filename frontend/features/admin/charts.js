"use client";

import { useState } from "react";

import { axisLabel, axisMax } from "@/lib/chart.mjs";
import { formatGHS } from "@/lib/money.mjs";
import { formatDay } from "@/lib/order-status.mjs";

import { Disclosure, Table } from "./blocks";

const period = (row) => (row.day === row.end ? formatDay(row.day) : `${formatDay(row.day)} to ${formatDay(row.end)}`);
const orders = (number) => `${number} order${number === 1 ? "" : "s"}`;

/**
 * Paid revenue as one column per day, week or month. Point, tap or use the arrow
 * keys to read a column. Numbers are only used for heights; amounts shown are the
 * server's own strings.
 */
export function SalesChart({ series, bucket }) {
  const [picked, setPicked] = useState(null);
  const index = picked !== null && picked < series.length ? picked : null;
  const values = series.map((row) => Number(row.revenue));
  const top = axisMax(Math.max(0, ...values));
  const best = values.indexOf(Math.max(0, ...values));
  const sold = values.some((value) => value > 0);
  const row = series[index ?? best];

  function point(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = Math.floor(((event.clientX - box.left) / box.width) * series.length);
    setPicked(Math.min(series.length - 1, Math.max(0, at)));
  }

  function key(event) {
    const last = series.length - 1;
    const to = { ArrowLeft: (index ?? last + 1) - 1, ArrowRight: (index ?? -1) + 1, Home: 0, End: last }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setPicked(Math.min(last, Math.max(0, to)));
  }

  return (
    <>
      <p aria-live="polite" className="min-h-10 text-sm">
        {sold ? (
          <>
            <span className="text-lg font-semibold tabular-nums">{formatGHS(row.revenue)}</span>{" "}
            <span className="text-muted">
              {index === null && `best ${bucket}, `}
              {period(row)}, {orders(row.orders)}
            </span>
          </>
        ) : (
          <span className="text-muted">No paid sales in this period.</span>
        )}
      </p>
      <div className="mt-2 flex gap-2">
        <div aria-hidden="true" className="relative h-44 w-9 shrink-0 text-right text-xs text-muted tabular-nums sm:h-56">
          {[1, 0.5, 0].map((step) => (
            <span key={step} className="absolute right-0 translate-y-1/2" style={{ bottom: `${step * 100}%` }}>
              {axisLabel(top * step)}
            </span>
          ))}
        </div>
        <div
          role="group"
          tabIndex={0}
          aria-label={`Paid revenue by ${bucket} in Ghana cedis. Use the left and right arrow keys to read each ${bucket}.`}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={(event) => event.pointerType === "mouse" && setPicked(null)}
          onKeyDown={key}
          className="relative h-44 min-w-0 flex-1 touch-pan-y sm:h-56"
        >
          {[1, 0.5, 0].map((step) => (
            <span key={step} aria-hidden="true" className="absolute inset-x-0 border-t border-line" style={{ bottom: `${step * 100}%` }} />
          ))}
          <div aria-hidden="true" className="absolute inset-0 flex items-end">
            {series.map((item, at) => (
              <div key={item.day} className={`flex h-full min-w-0 flex-1 items-end justify-center px-px ${at === index ? "bg-ink/5" : ""}`}>
                <div
                  className={`w-full max-w-6 rounded-t ${at === index ? "bg-brand-dark" : "bg-brand"}`}
                  style={{ height: `${(values[at] / top) * 100}%`, minHeight: values[at] ? 2 : 0 }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div aria-hidden="true" className="mt-1 flex justify-between pl-11 text-xs text-muted">
        <span>{formatDay(series[0].day)}</span>
        <span>{formatDay(series.at(-1).end)}</span>
      </div>
      <Disclosure summary="Show as a table">
        <Table
          caption={`Paid sales by ${bucket}`}
          columns={[bucket === "day" ? "Date" : "Period", "Orders", "Revenue"]}
          rows={series.map((item) => [item.day, period(item), item.orders, formatGHS(item.revenue)])}
        />
      </Disclosure>
    </>
  );
}

/** Ranked horizontal bars: [{ key, label, note, value, size }], where size sets the length. */
export function BarList({ items, empty }) {
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>;
  const most = Math.max(1, ...items.map((item) => item.size));
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.key} className="text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 break-words">
              {item.label}
              {item.note && <span className="block text-xs text-muted">{item.note}</span>}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{item.value}</span>
          </div>
          <div aria-hidden="true" className="mt-1.5 h-1.5 rounded-full bg-soft">
            <div className="h-full rounded-full bg-brand" style={{ width: `${(item.size / most) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
