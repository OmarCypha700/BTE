import { NextResponse } from "next/server";

const backendOrigin = () => process.env.BACKEND_ORIGIN || "http://127.0.0.1:8000";

// With Cache Components a page streams before notFound() runs, so it would answer
// 200. Asking the API first gives unknown products and brands a real 404.
async function exists(kind, slug) {
  if (!/^[-\w]{1,150}$/.test(slug)) return false;
  const path = kind === "products" ? `products/${slug}/` : "brands/";
  try {
    const response = await fetch(`${backendOrigin()}/api/v1/catalog/${path}`, {
      signal: AbortSignal.timeout(2500),
    });
    if (response.status === 404) return false;
    if (kind === "brands" && response.ok) {
      return (await response.json()).some((brand) => brand.slug === slug);
    }
  } catch {
    // Backend unreachable: let the page show its error state instead of a false 404.
  }
  return true;
}

export async function proxy(request) {
  const [, kind, slug] = request.nextUrl.pathname.split("/");
  if (await exists(kind, decodeURIComponent(slug))) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_missing", request.url), { status: 404 });
}

export const config = { matcher: ["/products/:slug", "/brands/:slug"] };
