import Image from "next/image";
import Link from "next/link";

import { DeviceArt } from "@/components/art/DeviceArt";
import { conditions } from "@/lib/listing.mjs";
import { formatGHS } from "@/lib/money.mjs";

export const artKind = (category) => ({ laptops: "laptop", tablets: "tablet" })[category] ?? "phone";

export function ProductCard({ product }) {
  return (
    <article className="group relative flex h-full flex-col rounded-xl bg-soft p-3 ring-brand has-[a:focus-visible]:ring-2 sm:p-4">
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-1 text-[11px] font-semibold">
        <span className="rounded bg-white px-2 py-1">{conditions[product.condition]}</span>
        {product.is_sample && <span className="rounded bg-amber-100 px-2 py-1 text-amber-900">Sample</span>}
      </div>
      {product.image ? (
        // Uploads are already resized by the backend.
        <Image
          src={product.image.url}
          alt=""
          width={400}
          height={320}
          unoptimized
          className="my-2 aspect-[5/4] w-full object-contain"
        />
      ) : (
        <DeviceArt kind={artKind(product.category)} className="my-2 aspect-[5/4] w-full" />
      )}
      <p className="text-xs text-muted">{product.brand}</p>
      <h3 className="text-sm font-medium break-words">
        <Link href={`/products/${product.slug}`} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none">
          {product.name}
        </Link>
      </h3>
      <p className="text-xs text-muted">{product.variant_cue}</p>
      <div className="mt-auto pt-2">
        {product.compare_at_price && (
          <p className="text-xs text-muted tabular-nums">
            <span className="sr-only">Was </span>
            <s>{formatGHS(product.compare_at_price)}</s>
          </p>
        )}
        <p className="text-sm font-bold tabular-nums sm:text-base">{formatGHS(product.price)}</p>
        {product.availability === "out_of_stock" && <p className="text-xs font-semibold text-red-700">Out of stock</p>}
      </div>
    </article>
  );
}

export function ProductGrid({ products, className = "md:grid-cols-4" }) {
  return (
    <ul className={`grid grid-cols-2 gap-3 sm:gap-4 ${className}`}>
      {products.map((product) => (
        <li key={product.slug}>
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}
