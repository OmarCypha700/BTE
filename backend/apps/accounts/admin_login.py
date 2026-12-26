from django.contrib import admin
from django.http import HttpResponse

from .throttles import LoginEmailThrottle, LoginIPThrottle


def admin_login(request, extra_context=None):
    """Django admin takes the same passwords as the API, so it gets the same limits."""
    if request.method == "POST":
        # A list, so that every limit counts the attempt.
        allowed = [t().allow_request(request, None) for t in (LoginEmailThrottle, LoginIPThrottle)]
        if not all(allowed):
            return HttpResponse(
                "Too many sign-in attempts. Wait a minute and try again.",
                status=429,
                content_type="text/plain",
            )
    return admin.site.login(request, extra_context)
