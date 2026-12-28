"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { FormDialog } from "@/components/ui/FormDialog";
import { TableSkeleton } from "@/components/ui/Skeletons";
import { staffApi } from "@/lib/staff-api";

import { ErrorBox, Field, input, Pager, useAction, useApi, useDialog } from "./ui";

/** The few things a draft needs. The rest is filled in on its own page. */
function NewProductDialog({ onClose }) {
  const router = useRouter();
  const action = useAction();
  const categories = useApi("/admin/categories/");
  const brands = useApi("/admin/brands/");
  function submit(event) {
    const body = Object.fromEntries(new FormData(event.currentTarget));
    action.run(async () => {
      const saved = await staffApi("/admin/products/", { method: "POST", body });
      // Close first, so it is not waiting here when staff come back.
      onClose();
      router.push(`/admin/products/${saved.id}`);
    });
  }
  const select = (name, label, options) => (
    <Field label={label}>
      <select name={name} required defaultValue="" className={input}>
        <option value="">{options ? "Choose…" : "Loading…"}</option>
        {options?.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </Field>
  );
  const problem = action.error ?? categories.error ?? brands.error;
  return (
    <FormDialog title="New product" submitLabel="Create draft" busy={action.busy} onClose={onClose} onSubmit={submit} footer={problem && <ErrorBox error={problem} />}>
      <p className="mb-4 text-sm text-muted">This creates a draft. Add details, variants and pictures next, then publish it.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" className="sm:col-span-2">
          <input name="name" required maxLength={120} className={input} />
        </Field>
        {select("category", "Category", categories.data)}
        {select("brand", "Brand", brands.data)}
      </div>
    </FormDialog>
  );
}

export function ProductList() {
  const [query, setQuery] = useState("");
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const dialog = useDialog();
  const params = new URLSearchParams({ q: query, page, ...(archived && { archived: "1" }) });
  const { data, error } = useApi(`/admin/products/?${params}`);

  function search(event) {
    event.preventDefault();
    setPage(1);
    setQuery(new FormData(event.currentTarget).get("q"));
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Products</h1>
        <Button onClick={() => dialog.open(true)}>New product</Button>
      </div>
      <form onSubmit={search} role="search" className="mb-4 flex flex-wrap items-center gap-3">
        <input name="q" type="search" aria-label="Search by name or SKU" placeholder="Name or SKU" className={`${input} mt-0 max-w-xs`} />
        <Button type="submit">Search</Button>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={archived} onChange={(e) => { setArchived(e.target.checked); setPage(1); }} />
          Archived
        </label>
      </form>
      <ErrorBox error={error} />
      {!data && !error && <TableSkeleton />}
      {data?.results.length === 0 && <p className="rounded-xl bg-soft p-6">No products found.</p>}
      {data?.results.length > 0 && (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Product table">
          <table role="table" className="stack w-full text-left text-sm md:min-w-[36rem]">
            <thead role="rowgroup">
              <tr role="row" className="border-b border-line">
                {["Name", "Category", "Brand", "Variants", "Status"].map((heading) => (
                  <th key={heading} role="columnheader" className="p-2">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {data.results.map((product) => (
                <tr key={product.id} role="row" className="border-b border-line">
                  <td role="cell" data-label="Name" className="p-2">
                    <Link href={`/admin/products/${product.id}`} className="inline-flex min-h-9 items-center font-semibold text-brand underline">
                      {product.name}
                    </Link>
                  </td>
                  <td role="cell" data-label="Category" className="p-2">{product.category_name}</td>
                  <td role="cell" data-label="Brand" className="p-2">{product.brand_name}</td>
                  <td role="cell" data-label="Variants" className="p-2">{product.variants.length}</td>
                  <td role="cell" data-label="Status" className="p-2">{product.is_archived ? "Archived" : product.is_published ? "Published" : "Draft"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager data={data} page={page} setPage={setPage} />
      {dialog.editing && <NewProductDialog onClose={dialog.close} />}
    </>
  );
}
