from django.urls import path

from . import admin_views as staff
from . import reports, views

urlpatterns = [
    path("delivery/options/", views.DeliveryOptionsView.as_view()),
    path("checkout/quote/", views.QuoteView.as_view()),
    path("checkout/", views.CheckoutView.as_view()),
    path("orders/<slug:reference>/", views.OrderLookupView.as_view()),
    path("admin/orders/", staff.OrderList.as_view()),
    path("admin/orders/<uuid:pk>/", staff.OrderDetail.as_view()),
    path("admin/orders/<uuid:pk>/transition/", staff.OrderTransition.as_view()),
    path("admin/delivery-methods/", staff.DeliveryList.as_view()),
    path("admin/delivery-methods/<uuid:pk>/", staff.DeliveryDetail.as_view()),
    path("admin/dashboard/", staff.Dashboard.as_view()),
    path("admin/reports/sales/", reports.SalesReport.as_view()),
    path("admin/reports/sales/export/", reports.SalesExport.as_view()),
    path("admin/reports/stock/", reports.StockReport.as_view()),
    path("admin/reports/stock/export/", reports.StockExport.as_view()),
]
