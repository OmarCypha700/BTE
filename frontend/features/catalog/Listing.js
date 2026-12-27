import Link from "next/link";
import { Suspense } from "react";

import { Button, ButtonLink } from "@/components/ui/Button";
import { ListingSkeleton } from "@/components/ui/Skeletons";
import { apiGet } from "@/lib/api";
import { cleanParams, conditions, sortOptions, toQuery, without } from "@/lib/listing.mjs";

import { ProductGrid } from "./ProductCard";

const field = "min-h-11 w-full rounded-md border border-field bg-white px-3 text-sm";

function Select({ name, label, value, options, any = "Any" }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <select name={name} defaultValue={value ?? ""} className={`${field} mt-1`}>
        <option value="">{any}</option>
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function Filters({ path, params, fixed, categories, brands, facets }) {
  const sizes = (values) => values.map((size) => [String(size), `${size}GB`]);
  return (
    // A plain GET form: it works without JavaScript and keeps the state in the URL.
    <form action={path} key={toQuery(params)} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
      {params.q && <input type="hidden" name="q" value={params.q} />}
      {!fixed.category && (
        <Select name="category" label="Category" value={params.category} options={categories.map((c) => [c.slug, c.name])} />
      )}
      {!fixed.brand && <Select name="brand" label="Brand" value={params.brand} options={brands.map((b) => [b.slug, b.name])} />}
      <Select name="condition" label="Condition" value={params.condition} options={Object.entries(conditions)} />
      <Select name="storage" label="Storage" value={params.storage} options={sizes(facets.storage)} />
      <Select name="ram" label="RAM" value={params.ram} options={sizes(facets.ram)} />
      <label className="block text-sm font-medium">
        Lowest price (GH₵)
        <input name="min_price" inputMode="decimal" pattern="\d+(\.\d{1,2})?" defaultValue={params.min_price} className={`${field} mt-1`} />
      </label>
      <label className="block text-sm font-medium">
        Highest price (GH₵)
        <input name="max_price" inputMode="decimal" pattern="\d+(\.\d{1,2})?" defaultValue={params.max_price} className={`${field} mt-1`} />
      </label>
      <Select name="sort" label="Sort by" value={params.sort} options={sortOptions.slice(1)} any="Default" />
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="in_stock" value="1" defaultChecked={params.in_stock === "1"} className="size-5" />
        In stock only
      </label>
      <Button type="submit">Apply filters</Button>
    </form>
  );
}

function Problem({ status, path }) {
  const invalid = status === 400 || status === 404;
  return (
    <div role="alert" className="rounded-xl bg-soft p-8 text-center">
      <p className="font-semibold">{invalid ? "Those filters or that page are not valid." : "We could not load products."}</p>
      <ButtonLink href={path} className="mt-4">
        {invalid ? "Clear filters" : "Try again"}
      </ButtonLink>
    </div>
  );
}

async function Results({ path, searchParams, fixed }) {
  const params = cleanParams(await searchParams);
  for (const key of Object.keys(fixed)) delete params[key];
  const query = { ...params, ...fixed };
  const [list, categories, brands] = await Promise.all([
    apiGet(`/catalog/products/${toQuery(query)}`),
    apiGet("/catalog/categories/"),
    apiGet("/catalog/brands/"),
  ]);
  if (!list.data) return <Problem status={list.status} path={path} />;

  const { results, count, page, pages, facets } = list.data;
  const names = {
    category: Object.fromEntries((categories.data ?? []).map((c) => [c.slug, c.name])),
    brand: Object.fromEntries((brands.data ?? []).map((b) => [b.slug, b.name])),
    condition: conditions,
  };
  const chipLabels = {
    q: "Search",
    min_price: "From GH₵",
    max_price: "Up to GH₵",
    ram: "RAM",
    storage: "Storage",
  };
  const chips = Object.entries(params)
    .filter(([key]) => key !== "sort" && key !== "page")
    .map(([key, value]) => {
      let text = names[key]?.[value] ?? value;
      if (key === "in_stock") text = "In stock";
      else if (chipLabels[key]) text = `${chipLabels[key]} ${value}${key === "ram" || key === "storage" ? "GB" : ""}`;
      return [key, text];
    });
  const filters = (
    <Filters path={path} params={params} fixed={fixed} categories={categories.data ?? []} brands={brands.data ?? []} facets={facets} />
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <details className="rounded-lg border border-line p-3 lg:hidden">
        <summary className="flex min-h-9 items-center font-semibold">Filters and sorting</summary>
        <div className="pt-3">{filters}</div>
      </details>
      <aside aria-label="Filters" className="hidden lg:block">
        {filters}
      </aside>
      <div>
        <h2 className="sr-only">Products</h2>
        <p className="mb-3 text-sm text-muted" role="status">
          {count} {count === 1 ? "product" : "products"}
        </p>
        {chips.length > 0 && (
          <ul aria-label="Active filters" className="mb-4 flex flex-wrap gap-2">
            {chips.map(([key, text]) => (
              <li key={key}>
                <Link href={`${path}${toQuery(without(params, key))}`} className="inline-flex min-h-9 items-center gap-2 rounded-md bg-soft px-3 text-sm hover:bg-blue-50">
                  {text} <span aria-hidden="true">×</span>
                  <span className="sr-only">(remove filter)</span>
                </Link>
              </li>
            ))}
            <li>
              <Link href={path} className="inline-flex min-h-9 items-center px-2 text-sm font-semibold text-brand underline">
                Clear all
              </Link>
            </li>
          </ul>
        )}
        {results.length > 0 ? (
          <ProductGrid products={results} className="md:grid-cols-3 xl:grid-cols-4" />
        ) : (
          <div className="rounded-xl bg-soft p-8 text-center">
            {chips.length > 0 ? (
              <>
                <p className="font-semibold">No products match.</p>
                <p className="mt-1 text-sm text-muted">Try fewer filters or a shorter search.</p>
                <ButtonLink href={path} className="mt-4">
                  Show everything
                </ButtonLink>
              </>
            ) : (
              <>
                <p className="font-semibold">There is nothing here yet.</p>
                {path !== "/shop" && (
                  <ButtonLink href="/shop" className="mt-4">
                    Browse the shop
                  </ButtonLink>
                )}
              </>
            )}
          </div>
        )}
        {pages > 1 && (
          <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4 text-sm">
            {page > 1 && (
              <ButtonLink variant="outline" href={`${path}${toQuery({ ...params, page: page - 1 })}`}>
                Previous
              </ButtonLink>
            )}
            <span>
              Page {page} of {pages}
            </span>
            {page < pages && (
              <ButtonLink variant="outline" href={`${path}${toQuery({ ...params, page: page + 1 })}`}>
                Next
              </ButtonLink>
            )}
          </nav>
        )}
      </div>
    </div>
  );
}

/** `fixed` holds filters set by the page itself, such as its category. */
export function Listing({ title, intro, path, searchParams, fixed = {} }) {
  return (
    <div className="shell py-6">
      <nav aria-label="Breadcrumb" className="text-xs text-muted">
        <Link href="/" className="inline-flex min-h-9 items-center hover:text-brand">
          Home
        </Link>
        <span aria-hidden="true"> / </span>
        <span aria-current="page">{title}</span>
      </nav>
      <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
      {intro && <p className="mt-1 text-muted">{intro}</p>}
      <div className="mt-6">
        <Suspense fallback={<ListingSkeleton />}>
          <Results path={path} searchParams={searchParams} fixed={fixed} />
        </Suspense>
      </div>
    </div>
  );
}
