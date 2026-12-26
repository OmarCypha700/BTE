import hashlib

from rest_framework.throttling import SimpleRateThrottle


class LoginEmailThrottle(SimpleRateThrottle):
    """Slow guessing against one account."""

    scope = "login_email"

    def get_cache_key(self, request, view):
        # The API sends `email`; the Django admin form calls the same thing `username`.
        if hasattr(request, "data"):
            value = request.data.get("email", "")
        else:
            value = request.POST.get("username", "")
        email = str(value).strip().lower()
        digest = hashlib.sha256(email.encode()).hexdigest()
        return self.cache_format % {"scope": self.scope, "ident": digest}


class LoginIPThrottle(SimpleRateThrottle):
    """A wider limit per address. Behind the proxy many people can share one."""

    scope = "login_ip"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class RegisterThrottle(LoginIPThrottle):
    scope = "register"


class ResetEmailThrottle(LoginEmailThrottle):
    """Stops one inbox being flooded with reset links."""

    scope = "reset_email"


class ResetIPThrottle(LoginIPThrottle):
    scope = "reset_ip"
