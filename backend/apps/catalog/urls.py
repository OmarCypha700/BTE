from django.urls import path

from . import admin_views as staff
from . import views

urlpatterns = [
    path("catalog/categories/", views.CategoryListView.as_view()),
    path("catalog/brands/", views.BrandListView.as_view()),
    path("catalog/products/", views.ProductListView.as_view()),
    path("catalog/products/<slug:slug>/", views.ProductDetailView.as_view()),
    path("catalog/sitemap/", views.SitemapView.as_view()),
    path("catalog/search/", views.ProductListView.as_view()),
    path("admin/categories/", staff.CategoryList.as_view()),
    path("admin/categories/<uuid:pk>/", staff.CategoryDetail.as_view()),
    path("admin/brands/", staff.BrandList.as_view()),
    path("admin/brands/<uuid:pk>/", staff.BrandDetail.as_view()),
    path("admin/products/", staff.ProductList.as_view()),
    path("admin/products/<uuid:pk>/", staff.ProductDetail.as_view()),
    path("admin/products/<uuid:pk>/publish/", staff.ProductPublish.as_view()),
    path("admin/products/<uuid:pk>/variants/", staff.VariantCreate.as_view()),
    path("admin/products/<uuid:pk>/images/", staff.ImageCreate.as_view()),
    path("admin/variants/<uuid:pk>/", staff.VariantDetail.as_view()),
    path("admin/images/<uuid:pk>/", staff.ImageDetail.as_view()),
    path("admin/inventory/", staff.InventoryList.as_view()),
    path("admin/inventory/<uuid:pk>/", staff.InventoryDetail.as_view()),
]
