"use client";

import { FileDown, FileSpreadsheet, FileText } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { ReportSkeleton } from "@/components/ui/Skeletons";
import { formatGHS } from "@/lib/money.mjs";
import { formatDay } from "@/lib/order-status.mjs";

import { Disclosure, Figures, Panel, Segmented, Table } from "./blocks";
import { BarList, SalesChart } from "./charts";
import { ErrorBox, Field, input, useApi, useStaff } from "./ui";

const count = (number, noun) => `${number} ${noun}${number === 1 ? "" : "s"}`;
const link = "inline-flex min-h-11 items-center gap-2 rounded-md border border-line px-3 text-sm font-semibold hover:border-brand hover:text-brand";

/** Download links. The server builds each file for the period on screen. */
function Exports({ path, query, what }) {
  const url = (extra) => `/api/v1${path}?${new URLSearchParams({ ...query, ...extra })}`;
  return (
    <div role="group" aria-label={`Export the ${what} report`} className="flex flex-wrap gap-2">
      {[["xlsx", "Excel", FileSpreadsheet], ["pdf", "PDF", FileText], ["csv", "CSV", FileDown]].map(([kind, text, Icon]) => (
        <a key={kind} className={link} href={url({ file: kind })} download aria-label={`Download ${what} report as ${text}`}>
          <Icon aria-hidden="true" className="size-4" />
          {text}
        </a>
      ))}
    </div>
  );
}

// Ghana is on GMT, so the UTC date is today's date there.
const iso = (date) => date.toISOString().slice(0, 10);

function preset(key) {
  const end = new Date();
  const start = new Date(end);
  if (key === "month") start.setUTCDate(1);
  else start.setUTCDate(start.getUTCDate() - (Number(key) - 1));
  return { start: iso(start), end: iso(end) };
}

function Sales() {
  const [chosen, setChosen] = useState("30");
  const [range, setRange] = useState({});
  const query = new URLSearchParams(range).toString();
  const { data, error } = useApi(`/admin/reports/sales/${query && `?${query}`}`);
  const busy = Boolean(data && ((range.start && data.start !== range.start) || (range.end && data.end !== range.end)));

  function choose(key) {
    setChosen(key);
    if (key !== "custom") setRange(preset(key));
  }

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setRange(Object.fromEntries([...form].filter(([, value]) => value)));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Period" value={chosen} onChange={choose} options={[["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["month", "This month"], ["custom", "Custom"]]} />
        {data && <Exports path="/admin/reports/sales/export/" query={{ start: data.start, end: data.end }} what="sales" />}
      </div>
      {chosen === "custom" && (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
          <Field label="From">
            <input type="date" name="start" defaultValue={data?.start} className={input} />
          </Field>
          <Field label="To">
            <input type="date" name="end" defaultValue={data?.end} className={input} />
          </Field>
          <Button type="submit">Apply</Button>
        </form>
      )}
      <ErrorBox error={error} />
      {!data && !error && <ReportSkeleton />}
      {data && (
        <>
          <p className="text-sm text-muted">
            Paid from {formatDay(data.start)} to {formatDay(data.end)}
          </p>
          <Figures
            busy={busy}
            items={[
              { label: "Paid revenue", value: formatGHS(data.totals.revenue), note: data.previous.change === null ? "No sales in the period before" : `${data.previous.change.startsWith("-") ? "Down" : "Up"} ${data.previous.change.replace("-", "")}% on the period before` },
              { label: "Paid orders", value: data.totals.orders, note: `${count(data.totals.units, "item")} sold` },
              { label: "Not yet paid", value: formatGHS(data.unpaid.value), note: `${count(data.unpaid.orders, "order")}, not revenue` },
              { label: "To refund", value: formatGHS(data.refund_due.value), note: `${count(data.refund_due.orders, "order")} cancelled after payment` },
            ]}
          />
          <div className="grid gap-4 xl:grid-cols-3">
            <Panel title="Revenue over time" className="xl:col-span-2" busy={busy}>
              <SalesChart key={`${data.start}${data.end}`} series={data.series} bucket={data.bucket} />
              <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-3 text-sm">
                {[["Items before discount", data.totals.subtotal], ["Discounts", data.totals.discount], ["Delivery", data.totals.delivery]].map(([label, value]) => (
                  <div key={label} className="flex flex-wrap gap-x-2">
                    <dt className="text-muted">{label}</dt>
                    <dd className="font-semibold tabular-nums">{formatGHS(value)}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
            <Panel title="Top products" busy={busy}>
              <BarList
                empty="Nothing sold in this period."
                items={data.by_item.slice(0, 7).map((row) => ({ key: `${row.sku}-${row.product_name}-${row.variant_label}`, label: row.product_name, note: row.variant_label, value: formatGHS(row.revenue), size: Number(row.revenue) }))}
              />
            </Panel>
          </div>
          <Panel title="Items sold" busy={busy}>
            <Table
              caption="Items sold, highest value first"
              columns={["Product", "SKU", "Units", "Value"]}
              rows={data.by_item.map((row) => [`${row.sku}-${row.product_name}-${row.variant_label}`, `${row.product_name} (${row.variant_label})`, row.sku, row.units, formatGHS(row.revenue)])}
              empty="Nothing sold in this period."
            />
            {data.by_item.length > 0 && (
              <Disclosure summary="More downloads">
                <a className={link} href={`/api/v1/admin/reports/sales/export/?start=${data.start}&end=${data.end}&detail=items`} download>
                  <FileDown aria-hidden="true" className="size-4" />
                  Every item sold, line by line (CSV)
                </a>
              </Disclosure>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}

/** How the variants on sale divide between healthy, low and sold out. */
function StockHealth({ totals }) {
  const parts = [
    ["In stock", totals.variants - totals.low_stock - totals.out_of_stock, "bg-brand"],
    ["Low", totals.low_stock, "bg-amber-500"],
    ["Out of stock", totals.out_of_stock, "bg-red-600"],
  ];
  return (
    <Panel title="Stock health">
      <div aria-hidden="true" className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-soft">
        {parts.filter(([, number]) => number > 0).map(([label, number, colour]) => (
          <div key={label} className={colour} style={{ flexGrow: number }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        {parts.map(([label, number, colour]) => (
          <li key={label} className="flex items-center gap-2">
            <span aria-hidden="true" className={`size-2.5 rounded-sm ${colour}`} />
            {label} <strong className="tabular-nums">{number}</strong>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Stock() {
  const { data, error } = useApi("/admin/reports/stock/");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Stock as it is now</p>
        {data && <Exports path="/admin/reports/stock/export/" query={{}} what="stock" />}
      </div>
      <ErrorBox error={error} />
      {!data && !error && <ReportSkeleton />}
      {data && (
        <>
          <Figures
            items={[
              { label: "Units on hand", value: data.totals.on_hand },
              { label: "Held for orders", value: data.totals.reserved },
              { label: "Variants on sale", value: data.totals.variants },
              { label: "Need restocking", value: data.totals.low_stock + data.totals.out_of_stock },
            ]}
          />
          <StockHealth totals={data.totals} />
          <Panel title="To restock">
            <Table
              caption="Variants low or out of stock, fewest first"
              columns={["Product", "SKU", "Available", "Held"]}
              rows={data.attention.map((row) => [row.sku, `${row.product} (${row.variant})`, row.sku, row.available, row.reserved])}
              empty="Nothing is low on stock."
            />
          </Panel>
        </>
      )}
    </div>
  );
}

export function Reports() {
  const { permissions } = useStaff();
  // Only the reports this role may read; the server checks the same permissions.
  const views = [
    ["sales", "Sales", "orders.view_revenue", Sales],
    ["stock", "Stock", "inventory.view_inventoryitem", Stock],
  ].filter(([, , permission]) => permissions.includes(permission));
  const [picked, setTab] = useState("sales");
  const [tab, , , View] = views.find(([key]) => key === picked) ?? views[0] ?? [];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Reports</h1>
        {views.length > 1 && <Segmented label="Report" value={tab} onChange={setTab} options={views} />}
      </div>
      {View ? <View /> : <p className="rounded-xl bg-soft p-6">Your role has no reports.</p>}
    </div>
  );
}
