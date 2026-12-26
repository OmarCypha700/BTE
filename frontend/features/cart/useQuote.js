"use client";

import { useEffect, useState } from "react";

import { shopApi } from "@/lib/shop-api";

/**
 * The server's price for these lines. `current` is false while a newer cart or
 * choice is still being priced, so nothing stale can be submitted.
 */
export function useQuote(items, methodId, region) {
  const request = items?.length
    ? JSON.stringify({ items, ...(methodId && { delivery_method_id: methodId }), ...(region && { region }) })
    : "";
  const [state, setState] = useState({ request: "", quote: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!request) return undefined;
    const controller = new AbortController();
    shopApi("/checkout/quote/", { body: JSON.parse(request), signal: controller.signal }).then(
      (quote) => setState({ request, quote, error: null }),
      (error) => error.name !== "AbortError" && setState({ request, quote: null, error }),
    );
    return () => controller.abort();
  }, [request, attempt]);

  return {
    quote: request ? state.quote : null,
    error: state.request === request ? state.error : null,
    current: state.request === request,
    refresh: () => setAttempt((value) => value + 1),
  };
}
