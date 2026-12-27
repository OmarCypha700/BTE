"""
A temporary public test site on free hosting (PythonAnywhere + Vercel), see
docs/TEST_HOSTING.md. Not for real customers: production uses `prod` and PostgreSQL.
"""

from .prod import *  # noqa: F403

# One web worker on the free plan, so rate-limit counts can live in memory.
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
# PythonAnywhere's "Force HTTPS" switch does this. Redirecting here as well risks a loop.
SECURE_SSL_REDIRECT = False
