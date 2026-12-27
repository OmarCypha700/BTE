import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ButtonLink } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";
import { ProductSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/States";
import { artKind, ProductGrid } from "@/features/catalog/ProductCard";
import { Gallery, VariantPicker } from "@/features/catalog/ProductView";
import { apiGet } from "@/lib/api";
import { jsonLdText, noIndex, pageMetadata, productJsonLd } from "@/lib/seo.mjs";

const getProduct = (slug) => apiGet(`/catalog/products/${encodeURIComponent(slug)}/`);

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { data } = await getProduct(slug);
  if (!data) return { title: "Product" };
  return pageMetadata(
    data.seo_title || data.name,
    `/products/${slug}`,
    data.seo_description || data.short_description || `${data.brand.name} ${data.name}.`,
    // Sample products must never be listed by a search engine.
    data.is_sample ? { robots: noIndex } : {},
  );
}

async function Product({ params, searchParams }) {
  const [{ slug }, { variant }] = await Promise.all([params, searchParams]);
  const { data: product, status } = await getProduct(slug);
  if (status === 404) notFound();
  if (!product) {
    return (
      <div className="shell py-10">
        <EmptyState title="We could not load this product" action={<ButtonLink href={`/products/${slug}`}>Try again</ButtonLink>}>
          <p>Please try again shortly.</p>
        </EmptyState>
      </div>
    );
  }

  const { variants, category } = product;
  const initial =
    variants.find((item) => item.sku === variant) ??
    variants.find((item) => item.availability !== "out_of_stock") ??
    variants[0];
  const categoryHref = ["phones", "laptops", "tablets"].includes(category.slug)
    ? `/${category.slug}`
    : `/shop?category=${category.slug}`;
  const specifications = Object.entries(product.specifications);
  const jsonLd = productJsonLd(product);

  return (
    <>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(jsonLd) }} />}
      <div className="shell py-6">
        <nav aria-label="Breadcrumb" className="mb-3 text-xs text-muted">
          <Link href="/" className="inline-flex min-h-9 items-center hover:text-brand">
            Home
          </Link>
          {" / "}
          <Link href={categoryHref} className="inline-flex min-h-9 items-center hover:text-brand">
            {category.name}
          </Link>
          {" / "}
          <span aria-current="page">{product.name}</span>
        </nav>
        <div className="grid gap-8 md:grid-cols-2">
          <Gallery key={slug} images={product.images} kind={artKind(category.slug)} />
          <div>
            <Link href={`/brands/${product.brand.slug}`} className="text-sm text-muted hover:text-brand">
              {product.brand.name}
            </Link>
            <h1 className="text-2xl font-semibold break-words sm:text-3xl">{product.name}</h1>
            {product.model_number && <p className="text-sm text-muted">Model {product.model_number}</p>}
            {product.is_sample && <p className="mt-2 inline-block rounded bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">Sample data, not a real product</p>}
            {product.short_description && <p className="mt-3 text-muted">{product.short_description}</p>}
            <VariantPicker key={slug} variants={variants} initialSku={initial.sku} />
            <dl className="mt-6 space-y-3 border-t border-line pt-4 text-sm">
              <div>
                <dt className="font-semibold">Delivery</dt>
                <dd className="text-muted">Available options and fees are shown at checkout.</dd>
              </div>
              <div>
                <dt className="font-semibold">Warranty</dt>
                <dd className="text-muted">{product.warranty_info || "No warranty information has been provided."}</dd>
              </div>
            </dl>
          </div>
        </div>
        {product.description && (
          <section aria-labelledby="description" className="mt-10 max-w-3xl">
            <h2 id="description" className="mb-3 text-lg font-bold">
              Description
            </h2>
            <p className="whitespace-pre-line text-muted">{product.description}</p>
          </section>
        )}
        {specifications.length > 0 && (
          <section aria-labelledby="specifications" className="mt-10 max-w-3xl">
            <h2 id="specifications" className="mb-3 text-lg font-bold">
              Specifications
            </h2>
            {specifications.map(([group, rows]) => (
              <div key={group} className="mb-5">
                <h3 className="mb-1 font-semibold">{group}</h3>
                <dl>
                  {Object.entries(rows).map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[2fr_3fr] gap-3 border-b border-line py-2 text-sm">
                      <dt className="text-muted">{label}</dt>
                      <dd className="break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </section>
        )}
      </div>
      {product.related.length > 0 && (
        <Section id="related" title="Related products" href={categoryHref}>
          <ProductGrid products={product.related} />
        </Section>
      )}
    </>
  );
}

export default function Page(props) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <Product {...props} />
    </Suspense>
  );
}
