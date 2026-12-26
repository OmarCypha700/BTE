import { connection } from "next/server";
import { cache } from "react";

const backendOrigin = () => process.env.BACKEND_ORIGIN || "http://127.0.0.1:8000";

/**
 * Server-side read of the public API. Returns { data } or { status }, where status 0
 * means the backend could not be reached. A failure is never mistaken for "no results".
 */
export const apiGet = cache(async (path) => {
  await connection();
  try {
    const response = await fetch(`${backendOrigin()}/api/v1${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return { status: response.status };
    return { data: await response.json() };
  } catch (error) {
    console.warn(`API unavailable for ${path}:`, error.message);
    return { status: 0 };
  }
});
