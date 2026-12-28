"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { DeviceArt } from "@/components/art/DeviceArt";
import { Button } from "@/components/ui/Button";
import { saveCart, useCart } from "@/features/cart/store";
import { addItem, MAX_QUANTITY } from "@/lib/cart.mjs";
import { conditions } from "@/lib/listing.mjs";
import { formatGHS } from "@/lib/money.mjs";

const stock = {
  in_stock: ["In stock", "text-green-800"],
  low_stock: ["Low stock: only a few left", "text-amber-800"],
  out_of_stock: ["Out of stock", "text-red-700"],
};

export function Gallery({ images, kind }) {
  const [index, setIndex] = useState(0);
  if (images.length === 0) {
    return (
      <div className="rounded-xl bg-soft p-6">
        <DeviceArt kind={kind} className="mx-auto aspect-[5/4] w-full max-w-md" />
        <p className="text-center text-xs text-muted">No photo yet</p>
      </div>
    );
  }
  const current = images[index] ?? images[0];
  return (
    <div>
      <div className="rounded-xl bg-soft p-4">
        <Image src={current.url} alt={current.alt} width={current.width} height={current.height} unoptimized preload className="mx-auto aspect-square w-full object-contain" />
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {images.map((image, position) => (
            <li key={image.url}>
              <button
                type="button"
                onClick={() => setIndex(position)}
                aria-label={`Show picture ${position + 1}: ${image.alt}`}
                aria-pressed={position === index}
                className="rounded-md border-2 border-line bg-soft p-1 aria-pressed:border-brand"
              >
                <Image src={image.url} alt="" width={64} height={64} unoptimized className="size-16 object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function VariantPicker({ variants, initialSku }) {
  const [sku, setSku] = useState(initialSku);
  const selected = variants.find((variant) => variant.sku === sku) ?? variants[0];
  const [stockText, stockColour] = stock[selected.availability];
  const cart = useCart();
  const [added, setAdded] = useState("");
  const inCart = cart?.find((line) => line.variant_id === selected.id)?.quantity ?? 0;
  const soldOut = selected.availability === "out_of_stock";

  // On a phone the main button is below the first screen, so a bar at the bottom
  // stands in for it until it, or the footer, comes into view.
  const mainButton = useRef(null);
  const [bar, setBar] = useState(false);
  useEffect(() => {
    const button = mainButton.current?.firstElementChild;
    const footer = document.querySelector("footer");
    if (!button) return undefined;
    const seen = new Map();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) seen.set(entry.target, entry.isIntersecting);
      setBar(![...seen.values()].some(Boolean));
    });
    observer.observe(button);
    if (footer) observer.observe(footer);
    return () => {
      observer.disconnect();
      setBar(false);
      // Next keeps this page after you leave it, so forget the confirmation.
      setAdded("");
    };
  }, []);

  // Keep a focused control from hiding behind the bar.
  useEffect(() => {
    if (!bar) return undefined;
    const root = document.documentElement;
    root.style.scrollPaddingBottom = "6rem";
    return () => {
      root.style.scrollPaddingBottom = "";
    };
  }, [bar]);

  const full = inCart >= MAX_QUANTITY;
  const disabled = cart === null || soldOut || full;
  const label = soldOut ? "Out of stock" : "Add to cart";

  function add() {
    saveCart(addItem(cart, selected.id));
    setAdded(selected.sku);
  }

  function choose(next) {
    setSku(next);
    setAdded("");
    const url = new URL(window.location.href);
    url.searchParams.set("variant", next);
    window.history.replaceState(null, "", url);
  }

  return (
    <div>
      <p className="mt-3 inline-block rounded bg-soft px-2 py-1 text-xs font-semibold">{conditions[selected.condition]}</p>
      <div aria-live="polite" className="mt-3">
        {selected.compare_at_price && (
          <p className="text-muted tabular-nums">
            <span className="sr-only">Was </span>
            <s>{formatGHS(selected.compare_at_price)}</s>
          </p>
        )}
        <p className="text-3xl font-bold tabular-nums">{formatGHS(selected.price)}</p>
        <p className={`mt-1 text-sm font-semibold ${stockColour}`}>{stockText}</p>
        <p className="text-xs text-muted">SKU {selected.sku}</p>
      </div>
      <fieldset className="mt-5">
        <legend className="mb-2 text-sm font-semibold">Choose an option</legend>
        <div className="grid gap-2">
          {variants.map((variant) => (
            <label key={variant.sku} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-line px-3 py-2 text-sm has-checked:border-brand has-checked:bg-blue-50">
              <input type="radio" name="variant" value={variant.sku} checked={variant.sku === selected.sku} onChange={() => choose(variant.sku)} />
              <span className="flex-1">{variant.label}</span>
              <span className="font-semibold tabular-nums">{formatGHS(variant.price)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div ref={mainButton} className="mt-5">
        <Button onClick={add} disabled={disabled} className="w-full">
          {label}
        </Button>
      </div>
      <p role="status" className="mt-2 min-h-5 text-sm">
        {added === selected.sku && `Added. ${inCart} in your cart. `}
        {inCart >= MAX_QUANTITY && `You can order up to ${MAX_QUANTITY} of one item. `}
        {inCart > 0 && (
          <Link href="/cart" className="font-semibold text-brand underline">
            View cart
          </Link>
        )}
      </p>
      {bar && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-line bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
          <div className="min-w-0 flex-1">
            <p className="font-bold tabular-nums">{formatGHS(selected.price)}</p>
            {added === selected.sku || full ? (
              <p className="text-sm">
                {full ? `Limit of ${MAX_QUANTITY} reached.` : "Added."}{" "}
                <Link href="/cart" className="inline-block py-1 font-semibold text-brand underline">
                  View cart ({inCart})
                </Link>
              </p>
            ) : (
              <p className="truncate text-sm text-muted">{selected.label}</p>
            )}
          </div>
          <Button onClick={add} disabled={disabled} className="shrink-0">
            {label}
          </Button>
        </div>
      )}
    </div>
  );
}
