import { securityHeaders } from "./lib/headers.mjs";
import { apiRewrites, trailingSlashRedirects } from "./lib/proxy.mjs";

// Read at build time: rebuild if the backend address changes.
const backendOrigin = process.env.BACKEND_ORIGIN || "http://127.0.0.1:8000";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // Fixed at build time everywhere. Otherwise pages rendered per request would
  // read the server's environment and disagree with the prerendered ones.
  env: {
    SITE_URL: process.env.SITE_URL || "http://localhost:3000",
    SITE_INDEXABLE: process.env.SITE_INDEXABLE || "false",
  },
  cacheComponents: true,
  partialPrefetching: true,
  // Django URLs end in "/". Next must not strip it from /api requests.
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  async headers() {
    const headers = securityHeaders(process.env.NODE_ENV === "development");
    return [{ source: "/:path*", headers }];
  },
  async redirects() {
    // New products are now started from a pop-up on the list.
    return [...trailingSlashRedirects, { source: "/admin/products/new", destination: "/admin/products", permanent: false }];
  },
  async rewrites() {
    return apiRewrites(backendOrigin);
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
