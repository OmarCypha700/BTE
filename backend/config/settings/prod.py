from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F403
from .base import (
    ALLOWED_HOSTS,
    EMAIL_BACKEND,
    PAYSTACK_SECRET_KEY,
    REST_FRAMEWORK,
    SECRET_KEY,
    SITE_URL,
    env,
)

if len(SECRET_KEY) < 50 or not ALLOWED_HOSTS:
    raise ImproperlyConfigured(
        "Production needs DJANGO_SECRET_KEY (50+ characters) and DJANGO_ALLOWED_HOSTS."
    )

# Payment returns, order links and password resets are all built from SITE_URL.
EMAILS_ON = not EMAIL_BACKEND.endswith("dummy.EmailBackend")
if (PAYSTACK_SECRET_KEY or EMAILS_ON) and not SITE_URL.startswith("https://"):
    raise ImproperlyConfigured("Payments and email in production need an https SITE_URL.")

SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_SSL_REDIRECT = True
# Public data that Next.js reads over the internal network, without HTTPS.
SECURE_REDIRECT_EXEMPT = [r"^api/v1/health/$", r"^api/v1/storefront/", r"^api/v1/catalog/"]
# Only safe behind a reverse proxy that always overwrites this header.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
# Start short; raise once HTTPS is confirmed on the real domain.
SECURE_HSTS_SECONDS = 3600

# Rate limits must be shared by every worker: `manage.py createcachetable` makes the table.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.db.DatabaseCache",
        "LOCATION": "django_cache",
        # The default of 300 would discard live rate-limit counters under ordinary traffic.
        "OPTIONS": {"MAX_ENTRIES": 100_000},
    }
}
# The reverse proxy replaces X-Forwarded-For, so its last entry is the real client.
REST_FRAMEWORK = {**REST_FRAMEWORK, "NUM_PROXIES": env.int("TRUSTED_PROXIES", default=1)}
