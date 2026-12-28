"use client";

import { ChevronDown, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { FormDialog } from "@/components/ui/FormDialog";
import { FormsSkeleton, ProductFormSkeleton } from "@/components/ui/Skeletons";
import { conditions } from "@/lib/listing.mjs";
import { formatGHS } from "@/lib/money.mjs";
import { rowsToSpecs, specsToRows } from "@/lib/specs.mjs";
import { ApiError, staffApi } from "@/lib/staff-api";

import { ErrorBox, Field, input, Notice, Status, useAction, useApi, useDialog } from "./ui";

const box = "rounded-xl border border-line p-4 sm:p-6";
const summary = "flex min-h-11 cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 py-2";
const part = "grid gap-4 border-t border-line pt-5 sm:grid-cols-2";

/** Specification rows. They have no `name`, so the form data leaves them out. */
function SpecRows({ rows, setRows }) {
  const nextId = useRef(rows.length);
  const change = (id, key, value) => setRows(rows.map((row) => (row.id === id ? { ...row, [key]: value } : row)));
  const add = () => setRows([...rows, { id: nextId.current++, group: rows.at(-1)?.group ?? "", label: "", value: "" }]);
  const cell = (row, index, key, title, max, placeholder, className) => (
    <Field label={title} className={className}>
      <input value={row[key]} onChange={(event) => change(row.id, key, event.target.value)} maxLength={max} placeholder={placeholder} aria-label={`${title}, specification ${index + 1}`} className={input} />
    </Field>
  );

  return (
    <div className="space-y-4 sm:col-span-2">
      {rows.map((row, index) => (
        <div key={row.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-end gap-2 border-b border-line pb-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)_2.75rem] sm:border-0 sm:pb-0">
          {cell(row, index, "group", "Group", 60, "Display", "")}
          {cell(row, index, "label", "Label", 60, "Size", "")}
          {cell(row, index, "value", "Value", 300, "6.1 inches", "col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto")}
          <button type="button" onClick={() => setRows(rows.filter((item) => item.id !== row.id))} aria-label={`Remove specification ${index + 1}`} className="col-start-3 row-start-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-md text-red-700 hover:bg-red-50 sm:col-start-auto sm:row-start-auto">
            <Trash2 aria-hidden="true" className="size-5" />
          </button>
        </div>
      ))}
      <Button variant="outline" onClick={add}>
        Add specification
      </Button>
    </div>
  );
}

function Details({ product, onSaved }) {
  const action = useAction();
  const categories = useApi("/admin/categories/");
  const brands = useApi("/admin/brands/");
  const [specs, setSpecs] = useState(() => specsToRows(product?.specifications).map((row, id) => ({ ...row, id })));
  // Keep a focused field from hiding behind the save bar.
  useEffect(() => {
    const root = document.documentElement;
    root.style.scrollPaddingBottom = "7rem";
    return () => {
      root.style.scrollPaddingBottom = "";
    };
  }, []);
  if (categories.error || brands.error) return <ErrorBox error={categories.error ?? brands.error} />;
  if (!categories.data || !brands.data) return <FormsSkeleton fields={6} />;

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    action.run(async () => {
      const body = Object.fromEntries(form);
      body.is_featured = form.has("is_featured");
      body.is_best_seller = form.has("is_best_seller");
      try {
        body.specifications = rowsToSpecs(specs);
      } catch (problem) {
        throw new ApiError(400, problem.message);
      }
      await staffApi(`/admin/products/${product.id}/`, { method: "PATCH", body });
      onSaved();
    });
  }

  const text = (name, label, max, props = {}) => (
    <Field label={label}>
      <input name={name} maxLength={max} defaultValue={product[name] ?? ""} className={input} {...props} />
    </Field>
  );
  const select = (name, label, options) => (
    <Field label={label}>
      <select name={name} required defaultValue={product[name] ?? ""} className={input}>
        <option value="">Choose…</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </Field>
  );
  const area = (name, label, value, rows) => (
    <Field label={label} className="sm:col-span-2">
      <textarea name={name} rows={rows} defaultValue={value} className={`${input} py-2`} />
    </Field>
  );

  return (
    <form onSubmit={submit} className={`${box} space-y-5`}>
      <h2 className="text-lg font-semibold">Details</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        {text("name", "Name", 120, { required: true })}
        {text("model_number", "Model number", 60)}
        {select("category", "Category", categories.data)}
        {select("brand", "Brand", brands.data)}
        {text("short_description", "Short description", 200)}
        {area("description", "Description", product.description ?? "", 5)}
      </div>

      <section className={part}>
        <h3 className="font-semibold sm:col-span-2">Specifications</h3>
        <SpecRows rows={specs} setRows={setSpecs} />
      </section>

      <section className={part}>
        <h3 className="font-semibold sm:col-span-2">Warranty and placement</h3>
        {text("warranty_info", "Warranty (only approved terms)", 300)}
        <div className="flex flex-wrap items-end gap-4 text-sm">
          {[["is_featured", "Featured"], ["is_best_seller", "Best seller (hand-picked)"]].map(([name, label]) => (
            <label key={name} className="flex min-h-11 items-center gap-2">
              <input type="checkbox" name={name} defaultChecked={product[name]} />
              {label}
            </label>
          ))}
        </div>
      </section>

      <details className="group border-t border-line pt-3">
        <summary className={`${summary} font-semibold`}>
          Search engines and web address
          <ChevronDown aria-hidden="true" className="ml-auto size-5 shrink-0 text-muted group-open:rotate-180" />
        </summary>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          {text("slug", "Web address name (blank to create from the name)", 140)}
          {text("seo_title", "Search engine title", 70)}
          {text("seo_description", "Search engine description", 160)}
        </div>
      </details>

      <div className="sticky bottom-0 z-10 -mx-4 -mb-4 space-y-2 rounded-b-xl border-t border-line bg-white p-4 sm:-mx-6 sm:-mb-6 sm:px-6">
        <Status action={action} />
        <Button type="submit" disabled={action.busy} className="w-full sm:w-auto">
          Save details
        </Button>
      </div>
    </form>
  );
}

function VariantDialog({ productId, variant, onClose, onSaved }) {
  const action = useAction();
  function submit(event) {
    const form = new FormData(event.currentTarget);
    action.run(async () => {
      const body = Object.fromEntries(form);
      for (const key of ["ram_gb", "storage_gb", "compare_at_price"]) body[key] ||= null;
      body.is_active = form.has("is_active");
      await staffApi(variant ? `/admin/variants/${variant.id}/` : `/admin/products/${productId}/variants/`, {
        method: variant ? "PATCH" : "POST",
        body,
      });
      onSaved(variant ? "Variant saved." : "Variant added.");
    });
  }
  const number = (name, label, props) => (
    <Field label={label}>
      <input name={name} type="number" defaultValue={variant?.[name] ?? ""} className={input} {...props} />
    </Field>
  );
  const money = (name, label, required) => (
    <Field label={label}>
      <input name={name} inputMode="decimal" pattern="\d+(\.\d{1,2})?" required={required} defaultValue={variant?.[name] ?? ""} className={input} />
    </Field>
  );

  return (
    <FormDialog title={variant ? `Edit ${variant.label}` : "Add a variant"} submitLabel={variant ? "Save variant" : "Add variant"} busy={action.busy} onClose={onClose} onSubmit={submit} footer={action.error && <ErrorBox error={action.error} />}>
      <p className="mb-4 text-sm text-muted">{variant ? <>SKU <span className="font-semibold break-all text-ink">{variant.sku}</span></> : "The SKU is created when you add the variant."}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Condition">
          <select name="condition" defaultValue={variant?.condition ?? "brand_new"} className={input}>
            {Object.entries(conditions).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Colour">
          <input name="colour" maxLength={40} defaultValue={variant?.colour} className={input} />
        </Field>
        {money("price", "Price (GH₵)", true)}
        {money("compare_at_price", "Was price (optional)")}
        {number("ram_gb", "RAM (GB)", { min: 1 })}
        {number("storage_gb", "Storage (GB)", { min: 1 })}
        {!variant && (
          <>
            <Field label="Opening stock">
              <input name="opening_quantity" type="number" min={0} defaultValue={0} className={input} />
            </Field>
            <Field label="Low stock at">
              <input name="threshold" type="number" min={0} defaultValue={2} className={input} />
            </Field>
          </>
        )}
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="is_active" defaultChecked={variant?.is_active ?? true} />
          On sale
        </label>
        {variant && (
          <Link href="/admin/inventory" className="flex min-h-11 items-center text-sm underline">
            Stock: {variant.quantity_on_hand} (change in Inventory)
          </Link>
        )}
      </div>
    </FormDialog>
  );
}

function ImageDialog({ productId, onClose, onSaved }) {
  const action = useAction();
  function upload(event) {
    const body = new FormData(event.currentTarget);
    action.run(async () => {
      await staffApi(`/admin/products/${productId}/images/`, { method: "POST", body });
      onSaved("Picture uploaded.");
    });
  }
  return (
    <FormDialog title="Add a picture" submitLabel="Upload" busy={action.busy} onClose={onClose} onSubmit={upload} footer={action.error && <ErrorBox error={action.error} />}>
      <div className="grid gap-4">
        <Field label="Picture (JPEG, PNG or WEBP, up to 5 MB)">
          <input name="image" type="file" required accept="image/jpeg,image/png,image/webp" className={`${input} py-2`} />
        </Field>
        <Field label="Description of the picture">
          <input name="alt_text" required maxLength={150} className={input} />
        </Field>
      </div>
    </FormDialog>
  );
}

function Images({ product, onSaved }) {
  const action = useAction();
  const dialog = useDialog();
  const add = useRef(null);
  const change = (id, body, method = "PATCH") => {
    dialog.open(null);
    return action.run(async () => {
      await staffApi(`/admin/images/${id}/`, { method, body });
      onSaved();
    });
  };
  // Swap positions with the image before, then number every image in order.
  const moveUp = (index) => {
    dialog.open(null);
    return action.run(async () => {
      const order = [...product.images];
      [order[index - 1], order[index]] = [order[index], order[index - 1]];
      for (const [position, image] of order.entries()) {
        await staffApi(`/admin/images/${image.id}/`, { method: "PATCH", body: { sort_order: position } });
      }
      onSaved();
    });
  };
  const remove = async (id) => {
    if (!window.confirm("Delete this image?")) return;
    // The button that had focus is going.
    if (await change(id, undefined, "DELETE")) add.current.focus();
  };

  return (
    <section aria-labelledby="images-title" className={box}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="images-title" className="text-lg font-semibold">
          Images
        </h2>
        <Button ref={add} onClick={() => dialog.open(true)}>
          Add picture
        </Button>
      </div>
      {product.images.length === 0 && <p className="rounded-lg bg-soft p-4 text-sm">No pictures yet.</p>}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {product.images.map((image, index) => (
          <li key={image.id} className="rounded-lg bg-soft p-3 text-sm">
            <Image src={image.url} alt={image.alt_text} width={300} height={240} unoptimized className="aspect-[5/4] w-full object-contain" />
            <p className="my-2 break-words">
              {image.alt_text} {image.is_primary && <strong>(main)</strong>}
            </p>
            <div className="flex flex-wrap gap-2">
              {!image.is_primary && (
                <Button variant="outline" disabled={action.busy} onClick={() => change(image.id, { is_primary: true })}>
                  Make main
                </Button>
              )}
              {index > 1 && (
                <Button variant="outline" disabled={action.busy} onClick={() => moveUp(index)}>
                  Move earlier
                </Button>
              )}
              <Button variant="outline" disabled={action.busy} onClick={() => remove(image.id)}>
                Delete
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-2 space-y-2">
        <Status action={action} />
        <Notice>{dialog.notice}</Notice>
      </div>
      {dialog.editing && (
        <ImageDialog
          productId={product.id}
          onClose={dialog.close}
          onSaved={(message) => {
            dialog.saved(message);
            onSaved();
          }}
        />
      )}
    </section>
  );
}

function Publishing({ product, onSaved }) {
  const router = useRouter();
  const action = useAction();
  const publish = () =>
    action.run(async () => {
      await staffApi(`/admin/products/${product.id}/publish/`, { method: "POST", body: { publish: !product.is_published } });
      onSaved();
    }, product.is_published ? "Hidden from the store." : "Published.");
  const archive = () =>
    window.confirm("Archive this product? It will leave the store.") &&
    action.run(async () => {
      await staffApi(`/admin/products/${product.id}/`, { method: "DELETE" });
      router.push("/admin/products");
    }, "Archived.");

  return (
    <div className={`${box} space-y-3`}>
      <p>
        Status: <strong>{product.is_archived ? "Archived" : product.is_published ? "Published" : "Draft"}</strong>
        {product.is_demo && " · sample data"}
      </p>
      {!product.is_archived && (
        <div className="flex flex-wrap gap-3">
          <Button variant={product.is_published ? "outline" : "primary"} disabled={action.busy} onClick={publish}>
            {product.is_published ? "Unpublish" : "Publish"}
          </Button>
          <Button variant="outline" disabled={action.busy} onClick={archive}>
            Archive
          </Button>
          {product.is_published && (
            <Link href={`/products/${product.slug}`} className="inline-flex min-h-11 items-center underline">
              View in store
            </Link>
          )}
        </div>
      )}
      <Status action={action} />
    </div>
  );
}

function Variants({ product, onSaved }) {
  const dialog = useDialog();
  return (
    <section aria-labelledby="variants-title" className={box}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 id="variants-title" className="text-lg font-semibold">
          Variants and prices
        </h2>
        <Button onClick={() => dialog.open({ variant: null })}>Add variant</Button>
      </div>
      {product.variants.length === 0 && <p className="rounded-lg bg-soft p-4 text-sm">No variants yet. Add one to set a price and stock.</p>}
      <ul className="divide-y divide-line">
        {product.variants.map((variant) => (
          <li key={variant.id} className="flex items-center gap-3 py-2">
            <p className="flex min-w-0 flex-1 flex-wrap gap-x-4 gap-y-1">
              <span className="font-semibold">{variant.label}</span>
              <span className="tabular-nums">{formatGHS(variant.price)}</span>
              <span className="text-sm text-muted">{variant.quantity_on_hand} in stock</span>
              {!variant.is_active && <span className="text-sm font-semibold text-amber-800">Not on sale</span>}
            </p>
            <Button variant="outline" aria-label={`Edit ${variant.label}`} onClick={() => dialog.open({ variant })}>
              Edit
            </Button>
          </li>
        ))}
      </ul>
      <Notice>{dialog.notice}</Notice>
      {dialog.editing && (
        <VariantDialog
          productId={product.id}
          variant={dialog.editing.variant}
          onClose={dialog.close}
          onSaved={(message) => {
            dialog.saved(message);
            onSaved();
          }}
        />
      )}
    </section>
  );
}

function ExistingProduct({ id }) {
  const { data: product, error, reload } = useApi(`/admin/products/${id}/`);
  if (error) return <ErrorBox error={error} />;
  if (!product) return <ProductFormSkeleton />;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold break-words">{product.name}</h1>
      <Publishing product={product} onSaved={reload} />
      <Details product={product} onSaved={reload} />
      <Variants product={product} onSaved={reload} />
      <Images product={product} onSaved={reload} />
    </div>
  );
}

export function ProductEditor({ id }) {
  return <ExistingProduct key={id} id={id} />;
}
