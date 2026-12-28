"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { FormDialog } from "@/components/ui/FormDialog";
import { TableSkeleton } from "@/components/ui/Skeletons";
import { staffApi } from "@/lib/staff-api";

import { ErrorBox, Field, input, Notice, Pager, useAction, useApi, useDialog } from "./ui";

const labels = { in_stock: "In stock", low_stock: "Low stock", out_of_stock: "Out of stock" };

function StockDialog({ item, onClose, onSaved, onStale }) {
  const action = useAction();
  function submit(event) {
    const body = { ...Object.fromEntries(new FormData(event.currentTarget)), expected_quantity: item.quantity_on_hand };
    action.run(async () => {
      try {
        await staffApi(`/admin/inventory/${item.variant_id}/`, { method: "PATCH", body });
      } catch (error) {
        // The figure on screen is out of date: fetch it so the next save can work.
        if (error.status === 409) onStale();
        throw error;
      }
      onSaved(`${item.sku} saved.`);
    });
  }
  return (
    <FormDialog title="Update stock" busy={action.busy} onClose={onClose} onSubmit={submit} footer={action.error && <ErrorBox error={action.error} />}>
      <p className="font-semibold break-words">{item.product}</p>
      <p className="text-sm text-muted">{item.label}</p>
      <p className="mb-4 text-xs break-all text-muted">{item.sku}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Quantity">
          <input key={item.quantity_on_hand} name="quantity_on_hand" type="number" min={item.quantity_reserved} required defaultValue={item.quantity_on_hand} className={input} />
          {item.quantity_reserved > 0 && <span className="mt-1 block text-xs font-normal text-muted">{item.quantity_reserved} held for unpaid orders</span>}
        </Field>
        <Field label="Low stock at">
          <input name="low_stock_threshold" type="number" min={0} required defaultValue={item.low_stock_threshold} className={input} />
        </Field>
        <Field label="Reason for change" className="sm:col-span-2">
          <input name="reason" required minLength={3} maxLength={200} className={input} />
        </Field>
      </div>
    </FormDialog>
  );
}

export function Inventory() {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, reload } = useApi(`/admin/inventory/?${new URLSearchParams({ q: query, page })}`);
  // Holds the variant id, so a reload after a clash hands the dialog the new figures.
  const dialog = useDialog();
  const editing = data?.results.find((item) => item.variant_id === dialog.editing);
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
      {!data && !error && <TableSkeleton />}
      <Notice>{dialog.notice}</Notice>
      {data?.results.length === 0 && <p className="rounded-xl bg-soft p-6">No stock records found.</p>}
      {data?.results.length > 0 && (
        <table role="table" aria-label="Stock" className="stack w-full text-left text-sm">
          <thead role="rowgroup">
            <tr role="row" className="border-b border-line">
              {["Product", "Status", "Quantity", "Low stock at"].map((heading) => (
                <th key={heading} role="columnheader" scope="col" className="p-2">
                  {heading}
                </th>
              ))}
              <th role="columnheader" scope="col" className="p-2">
                <span className="sr-only">Update</span>
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {data.results.map((item) => (
              <tr key={item.variant_id} role="row" className="border-b border-line">
                <td role="cell" className="p-2">
                  <div className="text-left">
                    <p className="font-semibold break-words">{item.product}</p>
                    <p className="text-muted">{item.label}</p>
                    <p className="text-xs break-all text-muted">{item.sku}</p>
                  </div>
                </td>
                <td role="cell" data-label="Status" className="p-2">
                  <div>
                    <p className="font-semibold">{labels[item.status]}</p>
                    {item.quantity_reserved > 0 && <p className="text-muted">{item.quantity_reserved} held for unpaid orders</p>}
                  </div>
                </td>
                <td role="cell" data-label="Quantity" className="p-2 tabular-nums">{item.quantity_on_hand}</td>
                <td role="cell" data-label="Low stock at" className="p-2 tabular-nums">{item.low_stock_threshold}</td>
                <td role="cell" className="p-2">
                  <Button variant="outline" className="ml-auto" aria-label={`Update stock, ${item.sku}`} onClick={() => dialog.open(item.variant_id)}>
                    Update
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {editing && (
        <StockDialog
          item={editing}
          onClose={dialog.close}
          onStale={reload}
          onSaved={(message) => {
            dialog.saved(message);
            reload();
          }}
        />
      )}
      <Pager data={data} page={page} setPage={setPage} />
    </>
  );
}
