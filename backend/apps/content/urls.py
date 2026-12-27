from django.urls import path

from . import admin_views as staff
from . import views

urlpatterns = [
    path(
        "storefront/settings/", views.PublicStoreSettingView.as_view(), name="storefront-settings"
    ),
    path("storefront/pages/", views.ApprovedPageList.as_view()),
    path("storefront/pages/<slug:slug>/", views.ApprovedPage.as_view()),
    path("storefront/banners/", views.BannerList.as_view()),
    path("admin/store-settings/", staff.StoreSettingsView.as_view()),
    path("admin/store-logo/", staff.StoreLogoView.as_view()),
    path("admin/pages/", staff.PageList.as_view()),
    path("admin/pages/<slug:slug>/", staff.PageDetail.as_view()),
    path("admin/banners/", staff.BannerAdminList.as_view()),
    path("admin/banners/<uuid:pk>/", staff.BannerAdminDetail.as_view()),
]
