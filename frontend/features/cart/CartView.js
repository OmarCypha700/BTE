"use client";

import { Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { DeviceArt } from "@/components/art/DeviceArt";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CartBodySkeleton, CartSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/States";
import { artKind } from "@/features/catalog/ProductCard";
import { MAX_QUANTITY, removeItem, setQuantity } from "@/lib/cart.mjs";
import { formatGHS } from "@/lib/money.mjs";

import { problemText, Totals } from "./lines";
import { saveCart, useCart } from "./store";
import { useQuote } from "./useQuote";

function Line({ line, item, items }) {
  const name = line?.name ?? "Item no longer available";
  return (
    <li className="flex gap-3 rounded-xl border border-line p-3 sm:p-4">
      {line?.image_url ? (
        <Image src={line.image_url} alt="" width={80} height={80} unoptimized className="size-20 shrink-0 rounded-lg bg-soft object-contain" />
      ) : (
        <DeviceArt kind={artKind(line?.category)} className="size-20 shrink-0 rounded-lg bg-soft p-2" />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-words">
          {line?.slug ? <Link href={`/products/${line.slug}`}>{name}</Link> : name}
        </p>
        {line?.label && <p className="text-sm text-muted">{line.label}</p>}
        {line?.is_sample && <p className="text-xs font-semibold text-amber-800">Sample data</p>}
        {line?.unit_price && <p className="text-sm tabular-nums">{formatGHS(line.unit_price)} each</p>}
        {line?.problem && (
          <p role="alert" className="mt-1 text-sm font-semibold text-red-700">
            {problemText(line)}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {line?.problem !== "unavailable" && (
            <label className="flex items-center gap-2 text-sm">
              Quantity
              <select
                value={item.quantity}
                onChange={(event) => saveCart(setQuantity(items, item.variant_id, Number(event.target.value)))}
                aria-label={`Quantity of ${name} ${line?.label ?? ""}`}
                className="min-h-11 rounded-md border border-field bg-white px-3"
              >
                {Array.from({ length: MAX_QUANTITY }, (_, index) => index + 1).map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={() => saveCart(removeItem(items, item.variant_id))}
            aria-label={`Remove ${name} ${line?.label ?? ""}`.trim()}
            title="Remove"
            className="grid size-11 place-items-center rounded-md text-red-700 hover:bg-red-50"
          >
            <Trash2 aria-hidden="true" className="size-5" />
          </button>
          {line?.line_total && <span className="ml-auto font-bold tabular-nums">{formatGHS(line.line_total)}</span>}
        </div>
      </div>
    </li>
  );
}

export function CartView() {
  const items = useCart();
  const { quote, error, current, refresh } = useQuote(items);

  if (items === null) return <CartSkeleton />;
  if (items.length === 0) {
    return (
      <div className="shell py-10">
        <EmptyState title="Your cart is empty" action={<ButtonLink href="/shop">Continue shopping</ButtonLink>}>
          <p>Items you add will appear here.</p>
        </EmptyState>
      </div>
    );
  }

  const lines = new Map(quote?.lines.map((line) => [line.variant_id, line]));
  const blocked = !current || !quote || quote.lines.some((line) => line.problem);

  return (
    <div className="shell py-6">
      <h1 className="mb-5 text-2xl font-semibold sm:text-3xl">Your cart</h1>
      {error && (
        <div role="alert" className="mb-4 rounded-xl bg-soft p-4">
          <p className="font-semibold">{error.message}</p>
          <Button variant="outline" onClick={refresh} className="mt-2">
            Try again
          </Button>
        </div>
      )}
      {!quote && !error && <CartBodySkeleton />}
      {quote && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <ul className="space-y-3">
            {items.map((item) => (
              <Line key={item.variant_id} item={item} items={items} line={lines.get(item.variant_id)} />
            ))}
          </ul>
          <div className="space-y-4 rounded-xl bg-soft p-4">
            <Totals subtotal={quote.subtotal} fee={null} total={null} />
            {blocked ? (
              <p className="text-sm font-semibold">{current ? "Fix the items above to check out." : "Updating…"}</p>
            ) : (
              <ButtonLink href="/checkout" className="w-full">
                Check out
              </ButtonLink>
            )}
            <ButtonLink href="/shop" variant="outline" className="w-full">
              Continue shopping
            </ButtonLink>
          </div>
        </div>
      )}
    </div>
  );
}
