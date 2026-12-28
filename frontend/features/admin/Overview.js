"use client";

import { ArrowDownRight, ArrowUpRight, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { DashboardSkeleton } from "@/components/ui/Skeletons";
import { formatGHS } from "@/lib/money.mjs";
import { formatWhen, orderStatus, paymentStatus } from "@/lib/order-status.mjs";

import { Figures, More, Panel, Segmented } from "./blocks";
import { BarList, SalesChart } from "./charts";
import { ErrorBox, useApi } from "./ui";

export function Change({ previous, days }) {
  if (previous.change === null) return `No sales in the ${days} days before`;
  const down = previous.change.startsWith("-");
  const Icon = down ? ArrowDownRight : ArrowUpRight;
  return (
    <>
      <span className={`inline-flex items-center gap-0.5 font-semibold ${down ? "text-red-700" : "text-green-800"}`}>
        <Icon aria-hidden="true" className="size-3.5" />
        {down ? "Down" : "Up"} {previous.change.replace("-", "")}%
      </span>{" "}
      on the {days} days before
    </>
  );
}

const sizeOf = (value) => Number(value);

function figures({ sales, orders, stock }) {
  const items = [];
  if (sales) {
    items.push(
      { label: `Paid revenue, ${sales.days} days`, value: formatGHS(sales.revenue), note: <Change previous={sales.previous} days={sales.days} />, href: "/admin/reports" },
      { label: `Paid orders, ${sales.days} days`, value: sales.orders, href: "/admin/reports" },
    );
  }
  if (orders) {
    items.push(
      { label: "To prepare", value: orders.to_prepare, note: "Confirmed or processing", href: "/admin/orders?status=to_prepare" },
      { label: "Awaiting payment", value: orders.awaiting_payment, href: "/admin/orders?status=pending_payment" },
    );
  }
  if (!items.length && stock) {
    items.push(
      { label: "Low stock", value: stock.low_stock, href: "/admin/inventory" },
      { label: "Out of stock", value: stock.out_of_stock, href: "/admin/inventory" },
    );
  }
  return items;
}

function RecentOrders({ rows, total, className }) {
  return (
    <Panel title="Recent orders" action={<More href="/admin/orders">All {total} orders</More>} className={className}>
      {rows.length === 0 && <p className="text-sm text-muted">Orders will appear here as customers place them.</p>}
      <ul className="divide-y divide-line">
        {rows.map((order) => (
          <li key={order.id} className="relative flex items-center justify-between gap-3 py-2.5 text-sm hover:bg-soft">
            <div className="min-w-0">
              <Link href={`/admin/orders/${order.id}`} className="font-semibold after:absolute after:inset-0">
                {order.customer_name}
              </Link>
              <p className="truncate text-muted">
                {order.reference}, {formatWhen(order.created_at)}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-semibold tabular-nums">{formatGHS(order.grand_total)}</p>
              <p className="text-muted">
                {orderStatus[order.status]}
                <span className="sr-only">, {paymentStatus[order.payment_status]}</span>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Restock({ rows, stock, className }) {
  return (
    <Panel title="Needs restocking" action={<More href="/admin/inventory">Inventory</More>} className={className}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Nothing is low on stock.</p>
      ) : (
        <>
          <p className="mb-1 text-sm text-muted">
            {stock.out_of_stock} out of stock, {stock.low_stock} low
          </p>
          <ul className="divide-y divide-line">
            {rows.map((row) => (
              <li key={row.sku} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{row.product}</p>
                  <p className="truncate text-muted">{row.variant}</p>
                </div>
                <p className={`shrink-0 font-semibold ${row.available ? "text-amber-800" : "text-red-700"}`}>
                  {row.available ? `${row.available} left` : "Sold out"}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

export function Overview() {
  const [days, setDays] = useState(30);
  const { data, error } = useApi(`/admin/dashboard/?days=${days}`);
  const sales = data?.sales;
  const busy = sales ? sales.days !== days : false;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Overview</h1>
        {sales && <Segmented label="Sales period" value={days} onChange={setDays} options={[[7, "7 days"], [30, "30 days"], [90, "90 days"]]} />}
      </div>
      <ErrorBox error={error} />
      {!data && !error && <DashboardSkeleton />}
      {data && (
        <>
          {data.payments_to_check > 0 && (
            <Link href="/admin/orders?attention=1" className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 hover:bg-amber-100">
              <TriangleAlert aria-hidden="true" className="size-5 shrink-0" />
              <span>
                <strong>
                  {data.payments_to_check} payment{data.payments_to_check === 1 ? "" : "s"} to check.
                </strong>{" "}
                Open the orders that need attention.
              </span>
            </Link>
          )}
          <Figures items={figures(data)} busy={busy} />
          <div className="grid gap-4 xl:grid-cols-3">
            {sales && (
              <>
                <Panel title="Sales" action={<More href="/admin/reports">Full report</More>} className="xl:col-span-2" busy={busy}>
                  <SalesChart key={sales.days} series={sales.series} bucket={sales.bucket} />
                </Panel>
                <Panel title="Top products" busy={busy}>
                  <BarList
                    empty="Nothing sold in this period."
                    items={sales.top_items.map((item) => ({ key: `${item.sku}-${item.product_name}-${item.variant_label}`, label: item.product_name, note: `${item.variant_label}, ${item.units} sold`, value: formatGHS(item.revenue), size: sizeOf(item.revenue) }))}
                  />
                </Panel>
              </>
            )}
            {data.recent_orders && <RecentOrders rows={data.recent_orders} total={data.orders.total} className={data.low_items ? "xl:col-span-2" : "xl:col-span-3"} />}
            {data.low_items && <Restock rows={data.low_items} stock={data.stock} className={data.recent_orders ? "" : "xl:col-span-3"} />}
          </div>
          {data.paid_revenue && <p className="text-sm text-muted">Paid revenue since the store opened: {formatGHS(data.paid_revenue)}</p>}
        </>
      )}
    </div>
  );
}
