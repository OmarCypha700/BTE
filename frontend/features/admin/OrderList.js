"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { TableSkeleton } from "@/components/ui/Skeletons";
import { formatGHS } from "@/lib/money.mjs";
import { formatWhen, orderStatus, paymentStatus } from "@/lib/order-status.mjs";

import { ErrorBox, input, Pager, useApi } from "./ui";

export function OrderList({ attention = false, status = "", payment = "" }) {
  const [filters, setFilters] = useState({ q: "", status, payment, ...(attention && { attention: "1" }) });
  const [page, setPage] = useState(1);
  const { data, error } = useApi(`/admin/orders/?${new URLSearchParams({ ...filters, page })}`);

  function apply(event) {
    event.preventDefault();
    setPage(1);
    setFilters(Object.fromEntries(new FormData(event.currentTarget)));
  }
  const select = (name, label, options, initial) => (
    <select name={name} defaultValue={initial} aria-label={label} className={`${input} mt-0 w-auto!`}>
      <option value="">{label}: any</option>
      {Object.entries(options).map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  );

  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Orders</h1>
      <form onSubmit={apply} role="search" className="mb-4 flex flex-wrap gap-3">
        <input name="q" type="search" aria-label="Search by reference, name or phone" placeholder="Reference, name or phone" className={`${input} mt-0 max-w-xs`} />
        {select("status", "Status", { to_prepare: "To prepare", ...orderStatus }, status)}
        {select("payment", "Payment", paymentStatus, payment)}
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="attention" value="1" defaultChecked={attention} />
          Payment needs attention
        </label>
        <Button type="submit">Apply</Button>
      </form>
      <ErrorBox error={error} />
      {!data && !error && <TableSkeleton />}
      {data?.results.length === 0 && <p className="rounded-xl bg-soft p-6">No orders found.</p>}
      {data?.results.length > 0 && (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Order table">
          <table role="table" className="stack w-full text-left text-sm md:min-w-[44rem]">
            <thead role="rowgroup">
              <tr role="row" className="border-b border-line">
                {["Reference", "Placed", "Customer", "Status", "Payment", "Total"].map((heading) => (
                  <th key={heading} role="columnheader" className="p-2">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {data.results.map((order) => (
                <tr key={order.id} role="row" className="border-b border-line">
                  <td role="cell" data-label="Reference" className="p-2">
                    <Link href={`/admin/orders/${order.id}`} className="inline-flex min-h-9 items-center font-semibold text-brand underline">
                      {order.reference}
                    </Link>
                  </td>
                  <td role="cell" data-label="Placed" className="p-2">{formatWhen(order.created_at)}</td>
                  <td role="cell" data-label="Customer" className="p-2">{order.customer_name}</td>
                  <td role="cell" data-label="Status" className="p-2">{orderStatus[order.status]}</td>
                  <td role="cell" data-label="Payment" className="p-2">{paymentStatus[order.payment_status]}</td>
                  <td role="cell" data-label="Total" className="p-2 tabular-nums">{formatGHS(order.grand_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager data={data} page={page} setPage={setPage} />
    </>
  );
}
