"use client";

import { useSyncExternalStore } from "react";

import { parseCart } from "@/lib/cart.mjs";

const KEY = "cart.v1";
const listeners = new Set();
let lastText;
let lastItems = [];
// Used when the browser refuses storage, so the cart still works for this visit.
let memory = null;

function read() {
  let text;
  try {
    text = window.localStorage.getItem(KEY);
  } catch {
    text = memory;
  }
  if (text !== lastText) {
    lastText = text;
    lastItems = parseCart(text);
  }
  return lastItems;
}

export function saveCart(items) {
  memory = JSON.stringify(items);
  try {
    window.localStorage.setItem(KEY, memory);
  } catch {
    // Kept in memory above.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  window.addEventListener("storage", listener); // Changes made in other tabs.
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** The cart's lines, or null until the browser has been read. */
export function useCart() {
  return useSyncExternalStore(subscribe, read, () => null);
}
