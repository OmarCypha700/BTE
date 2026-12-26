// Same-origin proxy to Django, so session and CSRF cookies need no CORS setup.

/** Rewrites for /api and Django's own admin. The slash form must come first. */
export function apiRewrites(backendOrigin) {
  const origin = backendOrigin.replace(/\/+$/, "");
  return ["/api", "/django-admin", "/django-static", "/media"].flatMap((prefix) => [
    { source: `${prefix}/:path*/`, destination: `${origin}${prefix}/:path*/` },
    { source: `${prefix}/:path*`, destination: `${origin}${prefix}/:path*` },
  ]);
}

/** Keeps one URL per page, since Next's built-in slash redirect is turned off. */
export const trailingSlashRedirects = [
  {
    source: "/:path((?!api/|django-admin/|django-static/|media/).+)/",
    destination: "/:path",
    permanent: true,
  },
];
