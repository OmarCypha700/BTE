"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { staffApi } from "@/lib/staff-api";

import { ErrorBox, Field, input, Pager, Status, useAction, useApi } from "./ui";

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
  return (
    <li className="rounded-xl border border-line p-4">
      <p className="font-semibold break-words">{item.product}</p>
      <p className="text-sm text-muted">
        {item.sku} · {item.label} · <strong>{labels[item.status]}</strong>
        {item.quantity_reserved > 0 && ` · ${item.quantity_reserved} held for unpaid orders`}
      </p>
      <form onSubmit={submit} aria-label={`Stock for ${item.sku}`} className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-[8rem_8rem_1fr_auto] md:items-end">
        <Field label="Quantity">
          <input key={item.quantity_on_hand} name="quantity_on_hand" type="number" min={item.quantity_reserved} required defaultValue={item.quantity_on_hand} className={input} />
        </Field>
        <Field label="Low stock at">
          <input name="low_stock_threshold" type="number" min={0} required defaultValue={item.low_stock_threshold} className={input} />
        </Field>
        <Field label="Reason for change" className="col-span-2 md:col-span-1">
          <input name="reason" required minLength={3} maxLength={200} className={input} />
        </Field>
        <Button type="submit" disabled={action.busy}>
          Save
        </Button>
      </form>
      <Status action={action} />
    </li>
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
      {!data && !error && <p role="status">Loading…</p>}
      {data?.results.length === 0 && <p className="rounded-xl bg-soft p-6">No stock records found.</p>}
      <ul className="space-y-3">
        {data?.results.map((item) => (
          <StockRow key={item.variant_id} item={item} onSaved={reload} />
        ))}
      </ul>
      <Pager data={data} page={page} setPage={setPage} />
    </>
  );
}
