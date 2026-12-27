"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { ReportSkeleton } from "@/components/ui/Skeletons";
import { formatGHS } from "@/lib/money.mjs";
import { formatDay } from "@/lib/order-status.mjs";

import { ErrorBox, Field, input, useApi } from "./ui";

const download = "inline-flex min-h-11 items-center text-sm font-semibold text-brand underline";

const count = (number, noun) => `${number} ${noun}${number === 1 ? "" : "s"}`;

function Figure({ label, value, note }) {
  return (
    <div className="rounded-xl bg-soft p-4">
      <p className="text-2xl font-bold tabular-nums break-words">{value}</p>
      <p className="text-sm">{label}</p>
      {note && <p className="text-xs text-muted">{note}</p>}
    </div>
  );
}

function Table({ caption, columns, rows, empty }) {
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    // Focusable so that keyboard users can scroll a wide table.
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table role="table" className="stack w-full text-left text-sm md:min-w-[28rem]">
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup">
          <tr role="row" className="border-b border-line">
            {columns.map((column) => (
              <th key={column} role="columnheader" scope="col" className="py-2 pr-3">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map(([key, ...cells]) => (
            <tr key={key} role="row" className="border-b border-line">
              {cells.map((value, index) => (
                <td key={columns[index]} role="cell" data-label={columns[index]} className="py-2 pr-3 tabular-nums">
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Sales() {
  const [query, setQuery] = useState("");
  const { data, error } = useApi(`/admin/reports/sales/${query}`);
  const range = data ? `?start=${data.start}&end=${data.end}` : "";

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const chosen = [...form].filter(([, value]) => value);
    setQuery(chosen.length ? `?${new URLSearchParams(chosen)}` : "");
  }

  return (
    <section aria-labelledby="sales" className="space-y-4">
      <h2 id="sales" className="text-lg font-semibold">Sales</h2>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <Field label="From">
          <input type="date" name="start" className={input} />
        </Field>
        <Field label="To">
          <input type="date" name="end" className={input} />
        </Field>
        <Button type="submit">Show</Button>
      </form>
      <ErrorBox error={error} />
      {!data && !error && <ReportSkeleton />}
      {data && (
        <>
          <p className="text-sm">
            Paid from {formatDay(data.start)} to {formatDay(data.end)}. Without dates, the last 30 days.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Figure label="Paid revenue" value={formatGHS(data.totals.revenue)} note={`Includes ${formatGHS(data.totals.delivery)} delivery`} />
            <Figure label="Paid orders" value={data.totals.orders} note={`${count(data.totals.units, "item")} sold`} />
            <Figure label="Not yet paid" value={formatGHS(data.unpaid.value)} note={`${count(data.unpaid.orders, "order")} placed; not revenue`} />
            <Figure label="To refund" value={formatGHS(data.refund_due.value)} note={`${count(data.refund_due.orders, "order")} cancelled after payment; not revenue`} />
          </div>
          <p className="flex flex-wrap gap-x-5">
            <a className={download} href={`/api/v1/admin/reports/sales/export/${range}`} download>
              Download orders (CSV)
            </a>
            <a className={download} href={`/api/v1/admin/reports/sales/export/${range}&detail=items`} download>
              Download items sold (CSV)
            </a>
          </p>
          <h3 className="font-semibold">By day</h3>
          <Table
            caption="Paid sales by day"
            columns={["Date", "Orders", "Revenue"]}
            rows={data.by_day.map((row) => [row.day, formatDay(row.day), row.orders, formatGHS(row.revenue)])}
            empty="No paid sales in this period."
          />
          <h3 className="font-semibold">Items sold</h3>
          <Table
            caption="Items sold, highest value first"
            columns={["Product", "SKU", "Units", "Value"]}
            rows={data.by_item.map((row) => [`${row.sku}-${row.product_name}-${row.variant_label}`, `${row.product_name} (${row.variant_label})`, row.sku, row.units, formatGHS(row.revenue)])}
            empty="Nothing sold in this period."
          />
        </>
      )}
    </section>
  );
}

function Stock() {
  const { data, error } = useApi("/admin/reports/stock/");
  return (
    <section aria-labelledby="stock" className="space-y-4">
      <h2 id="stock" className="text-lg font-semibold">Stock</h2>
      <ErrorBox error={error} />
      {!data && !error && <ReportSkeleton />}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Figure label="Units on hand" value={data.totals.on_hand} note={`${data.totals.reserved} held for orders`} />
            <Figure label="Active variants" value={data.totals.variants} />
            <Figure label="Low stock" value={data.totals.low_stock} />
            <Figure label="Out of stock" value={data.totals.out_of_stock} />
          </div>
          <a className={download} href="/api/v1/admin/reports/stock/export/" download>
            Download all stock (CSV)
          </a>
          <h3 className="font-semibold">To restock</h3>
          <Table
            caption="Variants low or out of stock"
            columns={["Product", "SKU", "Available", "Held"]}
            rows={data.attention.map((row) => [row.sku, `${row.product} (${row.variant})`, row.sku, row.available, row.reserved])}
            empty="Nothing is low on stock."
          />
        </>
      )}
    </section>
  );
}

export function Reports() {
  return (
    <div className="space-y-10">
      <h1 className="text-2xl font-semibold">Reports</h1>
      <Sales />
      <Stock />
    </div>
  );
}
