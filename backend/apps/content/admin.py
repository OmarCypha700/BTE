from django.contrib import admin

from .models import StoreSetting


@admin.register(StoreSetting)
class StoreSettingAdmin(admin.ModelAdmin):
    """Superuser only until the staff dashboard gets its own roles."""

    # Uploads go through the staff screen, which re-encodes them.
    exclude = ["logo"]

    def has_module_permission(self, request):
        return request.user.is_superuser

    def has_view_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_add_permission(self, request):
        return request.user.is_superuser and not StoreSetting.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False
