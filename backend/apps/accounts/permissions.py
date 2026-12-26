from rest_framework.permissions import BasePermission


class StaffPermission(BasePermission):
    """Signed-in staff holding the permission the view names for this method.

    Reading needs a view permission too. A method the view does not list is refused.
    """

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated and user.is_staff):
            return False
        if request.method == "OPTIONS":
            return True
        method = "GET" if request.method == "HEAD" else request.method
        required = getattr(view, "perms", {}).get(method)
        return bool(required) and user.has_perm(required)
