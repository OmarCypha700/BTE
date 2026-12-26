"use client";

import Link from "next/link";

import { formatGHS } from "@/lib/money.mjs";

import { ErrorBox, useApi } from "./ui";

function Count({ label, value, href }) {
  return (
    <Link href={href} className="rounded-xl bg-soft p-4 hover:bg-blue-50">
      <p className="text-3xl font-bold tabular-nums">{value}</p>
      <p className="text-sm">{label}</p>
    </Link>
  );
}

export function Overview() {
  const { data, error } = useApi("/admin/dashboard/");
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Overview</h1>
      <ErrorBox error={error} />
      {!data && !error && <p role="status">Loading…</p>}
      {data && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {data.orders && (
            <>
              <Count label="Awaiting payment" value={data.orders.awaiting_payment} href="/admin/orders" />
              <Count label="To prepare" value={data.orders.to_prepare} href="/admin/orders" />
              <Count label="All orders" value={data.orders.total} href="/admin/orders" />
            </>
          )}
          {data.payments_to_check > 0 && (
            <Count label="Payments to check" value={data.payments_to_check} href="/admin/orders?attention=1" />
          )}
          {data.paid_revenue && <Count label="Paid revenue" value={formatGHS(data.paid_revenue)} href="/admin/reports" />}
          {data.stock && (
            <>
              <Count label="Low stock" value={data.stock.low_stock} href="/admin/inventory" />
              <Count label="Out of stock" value={data.stock.out_of_stock} href="/admin/inventory" />
            </>
          )}
        </div>
      )}
    </>
  );
}
