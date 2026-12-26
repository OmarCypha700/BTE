"""Gunicorn settings. Read automatically from the working directory."""

import os

bind = "0.0.0.0:8000"
workers = int(os.environ.get("WEB_CONCURRENCY", "3"))
threads = 4
# Longer than the payment provider and mail server timeouts.
timeout = 60
accesslog = "-"
# Path only: query strings can carry references, and referrers are not needed.
access_log_format = '{"status":%(s)s,"method":"%(m)s","path":"%(U)s","ms":%(M)s}'
