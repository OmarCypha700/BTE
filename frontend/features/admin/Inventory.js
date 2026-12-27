"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { TableSkeleton } from "@/components/ui/Skeletons";
import { staffApi } from "@/lib/staff-api";

import { ErrorBox, input, Pager, useAction, useApi } from "./ui";

const labels = { in_stock: "In stock", low_stock: "Low stock", out_of_stock: "Out of stock" };

function StockRow({ item, onSaved }) {
  const action = useAction();
  function submit(event) {
    event.preventDefault();
    const element = event.currentTarget;
    const body = { ...Object.fromEntries(new FormData(element)), expected_quantity: item.quantity_on_hand };
    action.run(async () => {
      try {
        await staffApi(`/admin/inventory/${item.variant_id}/`, { method: "PATCH", body });
      } catch (error) {
        // The figure on screen is out of date: fetch it so the next save can work.
        if (error.status === 409) onSaved();
        throw error;
      }
      element.elements.reason.value = "";
      onSaved();
    });
  }
  const form = `stock-${item.variant_id}`;
  const cell = "p-2 align-top";
  return (
    <>
      <tr role="row" className="border-b border-line">
        <td role="cell" className={cell}>
          <div className="text-left">
            <p className="font-semibold break-words">{item.product}</p>
            <p className="text-muted">{item.label}</p>
            <p className="text-xs break-all text-muted">{item.sku}</p>
          </div>
        </td>
        <td role="cell" data-label="Status" className={cell}>
          <div>
            <p className="font-semibold">{labels[item.status]}</p>
            {item.quantity_reserved > 0 && <p className="text-muted">{item.quantity_reserved} held for unpaid orders</p>}
          </div>
        </td>
        <td role="cell" data-label="Quantity" className={cell}>
          <input key={item.quantity_on_hand} form={form} aria-label={`Quantity, ${item.sku}`} name="quantity_on_hand" type="number" min={item.quantity_reserved} required defaultValue={item.quantity_on_hand} className={`${input} mt-0 w-24!`} />
        </td>
        <td role="cell" data-label="Low stock at" className={cell}>
          <input form={form} aria-label={`Low stock at, ${item.sku}`} name="low_stock_threshold" type="number" min={0} required defaultValue={item.low_stock_threshold} className={`${input} mt-0 w-24!`} />
        </td>
        <td role="cell" data-label="Reason" className={cell}>
          <input form={form} aria-label={`Reason for change, ${item.sku}`} name="reason" required minLength={3} maxLength={200} className={`${input} mt-0`} />
        </td>
        <td role="cell" className={cell}>
          <div className="ml-auto text-right">
            <form id={form} onSubmit={submit} aria-label={`Stock for ${item.sku}`}>
              <Button type="submit" disabled={action.busy} aria-label={`Save ${item.sku}`}>
                Save
              </Button>
            </form>
            <p role="status" className="mt-1 font-semibold text-green-800">
              {action.done}
            </p>
          </div>
        </td>
      </tr>
      {action.error && (
        <tr role="row">
          <td role="cell" colSpan={6} className="p-2">
            <ErrorBox error={action.error} />
          </td>
        </tr>
      )}
    </>
  );
}

export function Inventory() {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, reload } = useApi(`/admin/inventory/?${new URLSearchParams({ q: query, page })}`);
  function search(event) {
    event.preventDefault();
    setPage(1);
    setQuery(new FormData(event.currentTarget).get("q"));
  }
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Inventory</h1>
      <form onSubmit={search} role="search" className="mb-4 flex gap-3">
        <input name="q" type="search" aria-label="Search by product or SKU" placeholder="Product or SKU" className={`${input} mt-0 max-w-xs`} />
        <Button type="submit">Search</Button>
      </form>
      <ErrorBox error={error} />
      {!data && !error && <TableSkeleton fields />}
      {data?.results.length === 0 && <p className="rounded-xl bg-soft p-6">No stock records found.</p>}
      {data?.results.length > 0 && (
        <table role="table" aria-label="Stock" className="stack w-full text-left text-sm">
          <thead role="rowgroup">
            <tr role="row" className="border-b border-line">
              {["Product", "Status", "Quantity", "Low stock at", "Reason for change"].map((heading) => (
                <th key={heading} role="columnheader" scope="col" className="p-2">
                  {heading}
                </th>
              ))}
              <th role="columnheader" scope="col" className="p-2">
                <span className="sr-only">Save</span>
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {data.results.map((item) => (
              <StockRow key={item.variant_id} item={item} onSaved={reload} />
            ))}
          </tbody>
        </table>
      )}
      <Pager data={data} page={page} setPage={setPage} />
    </>
  );
}
