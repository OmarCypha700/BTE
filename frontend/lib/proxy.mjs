// Same-origin proxy to Django, so session and CSRF cookies need no CORS setup.

/**
 * Rewrites for /api, Django's own admin, and its files. Pages and API addresses end in "/",
 * so their slash rule must come first. File addresses must not get one: on Vercel the slash
 * rule also matches without a slash and adds it, and the file is then "not found".
 */
export function apiRewrites(backendOrigin) {
  const origin = backendOrigin.replace(/\/+$/, "");
  const rule = (path) => ({ source: path, destination: `${origin}${path}` });
  return [
    ...["/api", "/django-admin"].flatMap((prefix) => [rule(`${prefix}/:path*/`), rule(`${prefix}/:path*`)]),
    ...["/django-static", "/media"].map((prefix) => rule(`${prefix}/:path*`)),
  ];
}

/** Keeps one URL per page, since Next's built-in slash redirect is turned off. */
export const trailingSlashRedirects = [
  {
    source: "/:path((?!api/|django-admin/|django-static/|media/).+)/",
    destination: "/:path",
    permanent: true,
  },
];
