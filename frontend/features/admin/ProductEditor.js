"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/Button";
import { FormsSkeleton, ProductFormSkeleton } from "@/components/ui/Skeletons";
import { conditions } from "@/lib/listing.mjs";
import { formatSpecs, parseSpecs } from "@/lib/specs.mjs";
import { ApiError, staffApi } from "@/lib/staff-api";

import { ErrorBox, Field, input, Status, useAction, useApi } from "./ui";

const box = "rounded-xl border border-line p-4 sm:p-6";

function Details({ product, onSaved }) {
  const router = useRouter();
  const action = useAction();
  const categories = useApi("/admin/categories/");
  const brands = useApi("/admin/brands/");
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
        body.specifications = parseSpecs(body.specifications);
      } catch (problem) {
        throw new ApiError(400, problem.message);
      }
      const saved = await staffApi(product ? `/admin/products/${product.id}/` : "/admin/products/", {
        method: product ? "PATCH" : "POST",
        body,
      });
      if (product) onSaved();
      else router.push(`/admin/products/${saved.id}`);
    });
  }

  const text = (name, label, max, props = {}) => (
    <Field label={label}>
      <input name={name} maxLength={max} defaultValue={product?.[name] ?? ""} className={input} {...props} />
    </Field>
  );
  const select = (name, label, options) => (
    <Field label={label}>
      <select name={name} required defaultValue={product?.[name] ?? ""} className={input}>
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
    <form onSubmit={submit} className={`${box} grid gap-4 sm:grid-cols-2`}>
      <h2 className="text-lg font-semibold sm:col-span-2">Details</h2>
      {text("name", "Name", 120, { required: true })}
      {text("model_number", "Model number", 60)}
      {select("category", "Category", categories.data)}
      {select("brand", "Brand", brands.data)}
      {text("slug", "Web address name (blank to create from the name)", 140)}
      {text("short_description", "Short description", 200)}
      {area("description", "Description", product?.description ?? "", 5)}
      {area("specifications", "Specifications, one per line: Group | Label | Value", formatSpecs(product?.specifications), 6)}
      {text("warranty_info", "Warranty (only approved terms)", 300)}
      {text("seo_title", "Search engine title", 70)}
      {text("seo_description", "Search engine description", 160)}
      <div className="flex flex-wrap gap-4 text-sm">
        {[["is_featured", "Featured"], ["is_best_seller", "Best seller (hand-picked)"]].map(([name, label]) => (
          <label key={name} className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name={name} defaultChecked={product?.[name]} />
            {label}
          </label>
        ))}
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Status action={action} />
        <Button type="submit" disabled={action.busy}>
          {product ? "Save details" : "Create draft"}
        </Button>
      </div>
    </form>
  );
}

function VariantForm({ productId, variant, onSaved }) {
  const action = useAction();
  function submit(event) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    action.run(async () => {
      const body = Object.fromEntries(form);
      for (const key of ["ram_gb", "storage_gb", "compare_at_price"]) body[key] ||= null;
      body.is_active = form.has("is_active");
      await staffApi(variant ? `/admin/variants/${variant.id}/` : `/admin/products/${productId}/variants/`, {
        method: variant ? "PATCH" : "POST",
        body,
      });
      if (!variant) element.reset();
      onSaved();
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
    <form onSubmit={submit} aria-label={variant ? `Variant ${variant.sku}` : "New variant"} className="grid grid-cols-2 gap-3 border-t border-line pt-4 md:grid-cols-4">
      <Field label="SKU">
        <input name="sku" required maxLength={40} defaultValue={variant?.sku} className={input} />
      </Field>
      <Field label="Condition">
        <select name="condition" defaultValue={variant?.condition ?? "brand_new"} className={input}>
          {Object.entries(conditions).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      {money("price", "Price (GH₵)", true)}
      {money("compare_at_price", "Was price (optional)")}
      {number("ram_gb", "RAM (GB)", { min: 1 })}
      {number("storage_gb", "Storage (GB)", { min: 1 })}
      <Field label="Colour">
        <input name="colour" maxLength={40} defaultValue={variant?.colour} className={input} />
      </Field>
      <label className="flex min-h-11 items-end gap-2 pb-3 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={variant?.is_active ?? true} />
        On sale
      </label>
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
      <div className="col-span-full space-y-2">
        <Status action={action} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant={variant ? "outline" : "primary"} disabled={action.busy}>
            {variant ? `Save ${variant.sku}` : "Add variant"}
          </Button>
          {variant && (
            <Link href="/admin/inventory" className="text-sm underline">
              Stock: {variant.quantity_on_hand} (change in Inventory)
            </Link>
          )}
        </div>
      </div>
    </form>
  );
}

function Images({ product, onSaved }) {
  const action = useAction();
  function upload(event) {
    event.preventDefault();
    const element = event.currentTarget;
    const body = new FormData(element);
    action.run(async () => {
      await staffApi(`/admin/products/${product.id}/images/`, { method: "POST", body });
      element.reset();
      onSaved();
    }, "Image uploaded.");
  }
  const change = (id, body, method = "PATCH") =>
    action.run(async () => {
      await staffApi(`/admin/images/${id}/`, { method, body });
      onSaved();
    });
  // Swap positions with the image before, then number every image in order.
  const moveUp = (index) =>
    action.run(async () => {
      const order = [...product.images];
      [order[index - 1], order[index]] = [order[index], order[index - 1]];
      for (const [position, image] of order.entries()) {
        await staffApi(`/admin/images/${image.id}/`, { method: "PATCH", body: { sort_order: position } });
      }
      onSaved();
    });

  return (
    <section aria-labelledby="images-title" className={box}>
      <h2 id="images-title" className="mb-3 text-lg font-semibold">
        Images
      </h2>
      <ul className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
              <Button variant="outline" disabled={action.busy} onClick={() => window.confirm("Delete this image?") && change(image.id, undefined, "DELETE")}>
                Delete
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <form onSubmit={upload} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Picture (JPEG, PNG or WEBP, up to 5 MB)">
          <input name="image" type="file" required accept="image/jpeg,image/png,image/webp" className={`${input} py-2`} />
        </Field>
        <Field label="Description of the picture">
          <input name="alt_text" required maxLength={150} className={input} />
        </Field>
        <Button type="submit" disabled={action.busy}>
          Upload
        </Button>
      </form>
      <div className="mt-2">
        <Status action={action} />
      </div>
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

function ExistingProduct({ id }) {
  const { data: product, error, reload } = useApi(`/admin/products/${id}/`);
  if (error) return <ErrorBox error={error} />;
  if (!product) return <ProductFormSkeleton />;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold break-words">{product.name}</h1>
      <Publishing product={product} onSaved={reload} />
      <Details product={product} onSaved={reload} />
      <section aria-labelledby="variants-title" className={`${box} space-y-4`}>
        <h2 id="variants-title" className="text-lg font-semibold">
          Variants and prices
        </h2>
        {product.variants.map((variant) => (
          <VariantForm key={variant.id} variant={variant} onSaved={reload} />
        ))}
        <h3 className="border-t border-line pt-4 font-semibold">Add a variant</h3>
        <VariantForm productId={product.id} onSaved={reload} />
      </section>
      <Images product={product} onSaved={reload} />
    </div>
  );
}

export function ProductEditor({ id }) {
  if (id) return <ExistingProduct key={id} id={id} />;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">New product</h1>
      <p className="text-muted">Create the draft, then add variants and pictures and publish it.</p>
      <Details />
    </div>
  );
}
