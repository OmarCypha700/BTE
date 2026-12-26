import { connection } from "next/server";
import { cache } from "react";

import { normaliseSettings } from "./settings-shape.mjs";

const backendOrigin = () => process.env.BACKEND_ORIGIN || "http://127.0.0.1:8000";

/**
 * Store settings, read on each request so staff edits show without a rebuild.
 * React's cache() shares one fetch between the components of a single request.
 * Render callers inside <Suspense>.
 */
export const getStoreSettings = cache(async () => {
  await connection();
  try {
    const response = await fetch(`${backendOrigin()}/api/v1/storefront/settings/`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return normaliseSettings(await response.json());
  } catch (error) {
    console.warn("Store settings unavailable:", error.message);
    return normaliseSettings(null);
  }
});

/** Missing owner input is flagged in development and hidden in production. */
export const showPending = process.env.NODE_ENV !== "production";
