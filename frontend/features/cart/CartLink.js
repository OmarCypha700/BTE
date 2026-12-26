"use client";

import { ShoppingBag } from "lucide-react";
import Link from "next/link";

import { countItems } from "@/lib/cart.mjs";

import { useCart } from "./store";

export function CartLink() {
  const count = countItems(useCart() ?? []);
  return (
    <Link
      href="/cart"
      aria-label={count ? `Cart, ${count} ${count === 1 ? "item" : "items"}` : "Cart"}
      className="relative grid size-11 place-items-center hover:text-brand"
    >
      <ShoppingBag aria-hidden="true" className="size-5" />
      {count > 0 && (
        <span aria-hidden="true" className="absolute top-1 right-0.5 min-w-4 rounded-full bg-brand px-1 text-center text-[10px] leading-4 font-bold text-white">
          {count}
        </span>
      )}
    </Link>
  );
}
